import Redis from 'ioredis';

let redis;

/**
 * In-memory stand-in for Redis (get/set/del/keys only).
 * Fine for a single local Node server: presence (user -> socket id) just lives in memory.
 * On Cloudflare Workers each isolate gets its own empty copy, so it behaves like "nobody online".
 */
class MemoryRedis {
    constructor() { this.store = new Map(); }
    async get(key) { return this.store.has(key) ? this.store.get(key) : null; }
    async set(key, value) { this.store.set(key, String(value)); return 'OK'; }
    async del(...keys) {
        let n = 0;
        for (const k of keys.flat()) if (this.store.delete(k)) n++;
        return n;
    }
    async keys(pattern = '*') {
        const re = new RegExp('^' + pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
        return [...this.store.keys()].filter((k) => re.test(k));
    }
    on() { return this; }
    once() { return this; }
    off() { return this; }
}

/**
 * Wraps a real ioredis client. If Redis is unreachable (bad host, network down, etc.)
 * every call falls back to the in-memory store instead of throwing, so the server never
 * crashes because of Redis.
 */
class ResilientRedis {
    constructor(client) {
        this.client = client;
        this.memory = new MemoryRedis();
        this.useMemory = false;
    }

    switchToMemory(reason) {
        if (this.useMemory) return;
        this.useMemory = true;
        console.warn(`⚠️ Redis unavailable (${reason}); using in-memory store instead.`);
        try { this.client.disconnect(); } catch { /* ignore */ }
    }

    async run(method, args) {
        if (!this.useMemory) {
            try {
                return await this.client[method](...args);
            } catch (err) {
                this.switchToMemory(err.message);
            }
        }
        return this.memory[method](...args);
    }

    get(...args) { return this.run('get', args); }
    set(...args) { return this.run('set', args); }
    del(...args) { return this.run('del', args); }
    keys(...args) { return this.run('keys', args); }
    on() { return this; }
    once() { return this; }
    off() { return this; }
}

export const connectRedis = (env) => {
    if (redis) return redis;

    const redisUrl = env?.REDIS_URL;
    // ioredis uses Node net sockets and can crash Cloudflare Worker isolates (Error 1101).
    // Never use it inside Workers; real Redis is only for the Node socket server.
    const isCloudflareWorker =
        typeof WebSocketPair !== 'undefined' ||
        (typeof caches !== 'undefined' && typeof caches.default !== 'undefined');

    if (!redisUrl || isCloudflareWorker) {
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
            retryStrategy: (times) => (times > 3 ? null : Math.min(times * 500, 2000)),
        });
        redis = new ResilientRedis(client);

        client.on('connect', () => console.log('✅ Redis Connected'));
        client.on('error', (err) => {
            // ENOTFOUND / ECONNREFUSED etc. — give up on Redis for this process.
            if (['ENOTFOUND', 'ECONNREFUSED', 'EAI_AGAIN', 'ETIMEDOUT'].includes(err.code)) {
                redis.switchToMemory(err.code);
            } else {
                console.error('❌ Redis Error:', err.message);
            }
        });
    } catch (err) {
        console.error('❌ Redis Connection Failed:', err.message);
        redis = new MemoryRedis();
    }

    return redis;
};

export const getRedis = () => {
    if (!redis) {
        console.log('⚠️ Redis requested before connect; using in-memory store.');
        redis = new MemoryRedis();
    }
    return redis;
};
