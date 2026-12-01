import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';

import { connectDB } from './config/db.js';
import { connectRedis } from './config/redis.js';
import { initCloudinary } from './config/cloudinary.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/user.js';
import echoRequestRoutes from './routes/echoRequest.js';
import conversationRoutes from './routes/conversation.js';
import messageRoutes from './routes/message.js';
import adminRoutes from './routes/admin.js';
import livekitRoutes from './routes/livekit.js';
import configRoutes from './routes/config.js';
import workspaceRoutes from './routes/workspace.js';
import meetRoutes from './routes/meet.js';


import { errorMessage } from './types.js';
import type { AppContext, AppEnv } from './types.js';
import type { Next } from 'hono';

const app = new Hono<AppEnv>();

// ─── CORS (Must be registered FIRST to intercept preflights and wrap errors) ─
app.use('*', async (c: AppContext, next: Next) => {
    const frontendUrl = c.env.FRONTEND_URL || 'http://localhost:5173';
    const corsMiddleware = cors({
        origin: frontendUrl,
        credentials: true,
        allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization'],
    });
    return corsMiddleware(c, next);
});

// ─── DB/Redis Connection (verified dynamically on every request) ─────────────
app.use('*', async (c: AppContext, next: Next) => {
    // Short-circuit OPTIONS requests immediately to prevent unnecessary DB/Redis connection attempts
    if (c.req.method === 'OPTIONS') {
        return await next();
    }

    // Merge process.env for Node.js local context compatibility
    const env = { ...process.env, ...c.env };
    c.env = env;
    // Attach env to context for controllers
    c.set('env', env);

    const path = c.req.path;
    const method = c.req.method;
    const frontendUrl = (env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

    // Lightweight Google OAuth paths — avoid Redis/Cloudinary (ioredis can 1101 on Workers)
    if (path === '/health' || path === '/livekit' || path === '/auth/google' || (path === '/config' && method === 'GET')) {
        return await next();
    }

    // No auth code yet (user cancelled / Google error) — redirect without touching DB
    if (path === '/auth/google/callback' && !c.req.query('code')) {
        return c.redirect(`${frontendUrl}/login?error=google_failed`);
    }

    try {
        await connectDB(env);
        // OAuth callback only needs Mongo + Google HTTP — skip Redis/Cloudinary to reduce 1101 risk
        if (path !== '/auth/google/callback') {
            connectRedis(env);
            initCloudinary(env);
        }
    } catch (err) {
        console.error('Dependency init failed:', err);
        if (path.startsWith('/auth/google')) {
            return c.redirect(`${frontendUrl}/login?error=google_auth_failed`);
        }
        throw err;
    }

    await next();
});

// ─── Logger ───────────────────────────────────────────────────────────────────
app.use('*', logger());

// ─── Routes ───────────────────────────────────────────────────────────────────
app.route('/auth', authRoutes);
app.route('/user', userRoutes);
app.route('/echo', echoRequestRoutes);
app.route('/conversation', conversationRoutes);
app.route('/message', messageRoutes);
app.route('/admin', adminRoutes);
app.route('/livekit', livekitRoutes);
app.route('/config', configRoutes);
app.route('/workspace', workspaceRoutes);
app.route('/meet', meetRoutes);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (c: AppContext) =>
    c.json({ status: 'ok', app: 'ECHO Backend (Cloudflare Workers)', timestamp: new Date() })
);

app.get('/test-jwt', async (c: AppContext) => {
    try {
        const jwtMod = await import('jsonwebtoken');
        const token = jwtMod.default.sign({ test: true }, c.env.JWT_SECRET || 'testsecret');
        return c.json({ ok: true, token });
    } catch (err) {
        return c.json({ error: errorMessage(err), stack: err instanceof Error ? err.stack : undefined }, 500);
    }
});

app.get('/test-redis', (c: AppContext) => {
    try {
        const client = connectRedis(c.env);
        return c.json({ ok: true, isConnected: !!client });
    } catch (err) {
        return c.json({ error: errorMessage(err), stack: err instanceof Error ? err.stack : undefined }, 500);
    }
});

app.get('/test-db', async (c: AppContext) => {
    try {
        await connectDB(c.env);
        return c.json({ ok: true, isConnected: true });
    } catch (err) {
        return c.json({ error: errorMessage(err), stack: err instanceof Error ? err.stack : undefined }, 500);
    }
});

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.notFound((c: AppContext) => c.json({ message: 'Route not found.' }, 404));

// ─── Global error handler ─────────────────────────────────────────────────────
app.onError((err, c) => {
    console.error('Unhandled error:', err);

    const frontendUrl = (c.env?.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

    // OAuth callback is a browser navigation — redirect instead of JSON/blank error page
    if (c.req.path.startsWith('/auth/google')) {
        return c.redirect(`${frontendUrl}/login?error=google_auth_failed`);
    }

    // Append CORS headers for error responses to avoid chrome blocking them as CORS anomalies
    c.header('Access-Control-Allow-Origin', frontendUrl);
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    return c.json({ message: err.message || 'Internal server error.' }, 500);
});

export default app;
