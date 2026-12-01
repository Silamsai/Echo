import type { Context } from 'hono';
import type { Server as SocketServer } from 'socket.io';
import type { Types } from 'mongoose';

/** Environment variables / Worker bindings (see .dev.vars.example). */
export interface Env {
    NODE_ENV?: string;
    PORT?: string;
    FRONTEND_URL?: string;

    MONGO_URI?: string;
    REDIS_URL?: string;

    JWT_SECRET?: string;
    JWT_EXPIRES_IN?: string;

    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    GOOGLE_CALLBACK_URL?: string;

    CLOUDINARY_CLOUD_NAME?: string;
    CLOUDINARY_API_KEY?: string;
    CLOUDINARY_API_SECRET?: string;

    EMAIL_HOST?: string;
    EMAIL_PORT?: string;
    EMAIL_SECURE?: string;
    EMAIL_USER?: string;
    EMAIL_PASS?: string;
    EMAIL_FROM?: string;
    EMAIL_PHYSICAL_ADDRESS?: string;

    ADMIN_SECRET?: string;

    LIVEKIT_URL?: string;
    LIVEKIT_API_KEY?: string;
    LIVEKIT_API_SECRET?: string;

    [key: string]: string | undefined;
}

/** The signed-in user as loaded by verifyToken (lean document, no password hash). */
export interface AuthUser {
    _id: Types.ObjectId;
    username: string;
    email: string;
    nickname?: string;
    avatar?: string;
    bio?: string;
    isAdmin?: boolean;
    isBanned?: boolean;
    provider?: 'local' | 'google';
    blockedUsers?: Types.ObjectId[];
    mutedConversations?: Types.ObjectId[];
    pinnedConversations?: Types.ObjectId[];
    mutedWorkspaces?: Types.ObjectId[];
    pinnedWorkspaces?: Types.ObjectId[];
}

export interface AppVariables {
    user: AuthUser;
    env: Env;
    io?: SocketServer;
}

export type AppEnv = { Bindings: Env; Variables: AppVariables };

/** Hono context for every Echo route handler. */
export type AppContext = Context<AppEnv>;

/** Message of an unknown thrown value. */
export const errorMessage = (err: unknown): string =>
    err instanceof Error ? err.message : String(err);
