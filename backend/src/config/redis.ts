import { Redis } from 'ioredis';
import type { Env } from '../types.js';
import { errorMessage } from '../types.js';

/** The small slice of the Redis API Echo uses. */
export interface KeyValueStore {
    get(key: string): Promise<string | null>;
    set(key: string, value: string | number): Promise<unknown>;
    del(...keys: (string | string[])[]): Promise<number>;
    keys(pattern?: string): Promise<string[]>;
}

let redis: KeyValueStore | undefined;

/**
 * In-memory stand-in for Redis (get/set/del/keys only).
 * Fine for a single local Node server: presence (user -> socket id) just lives in memory.
 * On Cloudflare Workers each isolate gets its own empty copy, so it behaves like "nobody online".
 */
class MemoryRedis implements KeyValueStore {
    private store = new Map<string, string>();

    async get(key: string) { return this.store.get(key) ?? null; }
    async set(key: string, value: string | number) { this.store.set(key, String(value)); return 'OK'; }
    async del(...keys: (string | string[])[]) {
        let n = 0;
        for (const k of keys.flat()) if (this.store.delete(k)) n++;
        return n;
    }
    async keys(pattern = '*') {
        const re = new RegExp('^' + pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
        return [...this.store.keys()].filter((k) => re.test(k));
    }
}

/**
 * Wraps a real ioredis client. If Redis is unreachable (bad host, network down, etc.)
 * every call falls back to the in-memory store instead of throwing, so the server never
 * crashes because of Redis.
 */
class ResilientRedis implements KeyValueStore {
    private memory = new MemoryRedis();
    private useMemory = false;

    constructor(private client: Redis) {}

    switchToMemory(reason: string) {
        if (this.useMemory) return;
        this.useMemory = true;
        console.warn(`⚠️ Redis unavailable (${reason}); using in-memory store instead.`);
        try { this.client.disconnect(); } catch { /* ignore */ }
    }

    private async run<T>(real: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
        if (!this.useMemory) {
            try {
                return await real();
            } catch (err) {
                this.switchToMemory(errorMessage(err));
            }
        }
        return fallback();
    }

    get(key: string) {
        return this.run(() => this.client.get(key), () => this.memory.get(key));
    }
    set(key: string, value: string | number) {
        return this.run<unknown>(() => this.client.set(key, value), () => this.memory.set(key, value));
    }
    del(...keys: (string | string[])[]) {
        const flat = keys.flat();
        return this.run(() => this.client.del(...flat), () => this.memory.del(...flat));
    }
    keys(pattern = '*') {
        return this.run(() => this.client.keys(pattern), () => this.memory.keys(pattern));
    }
}

// Present only inside the Cloudflare Workers runtime
declare const WebSocketPair: unknown;

const isCloudflareWorker = (): boolean =>
    typeof WebSocketPair !== 'undefined' ||
    (typeof caches !== 'undefined' && typeof (caches as unknown as { default?: unknown }).default !== 'undefined');

export const connectRedis = (env: Env): KeyValueStore => {
    if (redis) return redis;

    const redisUrl = env?.REDIS_URL;
    // ioredis uses Node net sockets and can crash Cloudflare Worker isolates (Error 1101).
    // Never use it inside Workers; real Redis is only for the Node socket server.
    if (!redisUrl || isCloudflareWorker()) {
        console.log(!redisUrl
            ? '⚠️ No REDIS_URL provided; using in-memory store.'
            : '⚠️ Cloudflare Worker detected; using in-memory store (skip ioredis).');
        redis = new MemoryRedis();
        return redis;
    }

    try {
        const client = new Redis(redisUrl, {
            maxRetriesPerRequest: 1,
            connectTimeout: 3000,
            lazyConnect: true,
            tls: redisUrl.startsWith('rediss://') ? {} : undefined,
            // Stop reconnecting after a few failures instead of retrying forever.
            retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 500, 2000)),
        });
        const resilient = new ResilientRedis(client);
        redis = resilient;

        client.on('connect', () => console.log('✅ Redis Connected'));
        client.on('error', (err: NodeJS.ErrnoException) => {
            // ENOTFOUND / ECONNREFUSED etc. — give up on Redis for this process.
            if (err.code && ['ENOTFOUND', 'ECONNREFUSED', 'EAI_AGAIN', 'ETIMEDOUT'].includes(err.code)) {
                resilient.switchToMemory(err.code);
            } else {
                console.error('❌ Redis Error:', err.message);
            }
        });
    } catch (err) {
        console.error('❌ Redis Connection Failed:', errorMessage(err));
        redis = new MemoryRedis();
    }

    return redis;
};

export const getRedis = (): KeyValueStore => {
    if (!redis) {
        console.log('⚠️ Redis requested before connect; using in-memory store.');
        redis = new MemoryRedis();
    }
    return redis;
};
