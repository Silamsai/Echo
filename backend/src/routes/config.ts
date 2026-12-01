import { Hono } from 'hono';
import { verifyToken, verifyAdmin } from '../middleware/verifyToken.js';
import { getConfig, updateConfig, uploadLogo } from '../controllers/configController.js';
import type { AppEnv } from '../types.js';

const config = new Hono<AppEnv>();

// Public
config.get('/', getConfig);

// Admin-only
config.put('/', verifyToken, verifyAdmin, updateConfig);
config.post('/upload-logo', verifyToken, verifyAdmin, uploadLogo);

export default config;
