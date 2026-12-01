import AppConfig from '../models/AppConfig.js';

import { parseFile, uploadToCloudinary } from '../middleware/upload.js';
import { connectDB } from '../config/db.js';
import type { AppContext } from '../types.js';

let cachedConfig: Record<string, unknown> | null = null;

// ─── GET /config ─────────────────────────────────────────────────────────────
export const getConfig = async (c: AppContext) => {
    if (cachedConfig) {
        return c.json(cachedConfig, 200);
    }
    try {
        await connectDB(c.env);
        let config = await AppConfig.findOne({ key: 'main_config' });
        if (!config) {
            config = await AppConfig.create({ key: 'main_config' });
        }
        cachedConfig = config.toObject();
        return c.json(cachedConfig, 200);
    } catch (err) {
        console.error('Get config error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── PUT /config ─────────────────────────────────────────────────────────────
export const updateConfig = async (c: AppContext) => {
    try {
        const body = await c.req.json();
        const { sidebarIcons, features } = body;

        await connectDB(c.env);
        let config = await AppConfig.findOne({ key: 'main_config' });
        if (!config) {
            config = new AppConfig({ key: 'main_config' });
        }

        if (sidebarIcons) {
            config.sidebarIcons = { ...config.sidebarIcons, ...sidebarIcons };
        }
        if (features) {
            config.features = { ...config.features, ...features };
        }

        await config.save();
        cachedConfig = config.toObject ? config.toObject() : config;
        return c.json({ message: 'App configuration updated.', config }, 200);
    } catch (err) {
        console.error('Update config error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── POST /config/upload-logo ───────────────────────────────────────────────
export const uploadLogo = async (c: AppContext) => {
    try {
        const { body, file } = await parseFile(c, 'logo');
        if (!file) return c.json({ message: 'No image file provided.' }, 400);

        // target: 'logo' (default) or one of the sidebar icon keys
        const ICON_KEYS = ['chats', 'search', 'requests', 'profile', 'settings'] as const;
        type IconKey = (typeof ICON_KEYS)[number];
        const target: IconKey | 'logo' = ICON_KEYS.find((k) => k === body?.target) ?? 'logo';

        const result = await uploadToCloudinary(file.buffer, {
            folder: 'echo/branding',
            transformation: [{ width: 200, height: 200, crop: 'limit' }],
        });

        await connectDB(c.env);
        let config = await AppConfig.findOne({ key: 'main_config' });
        if (!config) {
            config = new AppConfig({ key: 'main_config' });
        }
        if (target === 'logo') {
            config.logoUrl = result.secure_url;
        } else {
            config.set(`sidebarIcons.${target}`, result.secure_url);
        }
        await config.save();

        cachedConfig = config.toObject();

        return c.json({
            message: 'Branding image uploaded successfully.',
            url: result.secure_url,
            logoUrl: config.logoUrl,
            config: cachedConfig,
        }, 200);
    } catch (err) {
        console.error('Upload logo error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};
