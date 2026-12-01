import { Hono } from 'hono';
import { verifyToken, verifyAdmin } from '../middleware/verifyToken.js';
import {
    getStats, getAllUsers, banUser, deleteUser,
    makeAdmin, updateAdminAccount,
} from '../controllers/adminController.js';
import type { AppEnv } from '../types.js';

const admin = new Hono<AppEnv>();

// All admin routes require JWT + admin flag
admin.use('*', verifyToken, verifyAdmin);

admin.get('/stats', getStats);
admin.get('/users', getAllUsers);
admin.put('/user/:userId/ban', banUser);
admin.put('/user/:userId/make-admin', makeAdmin);
admin.delete('/user/:userId', deleteUser);
admin.put('/account', updateAdminAccount);

export default admin;
