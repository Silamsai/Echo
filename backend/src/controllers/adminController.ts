import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import EchoRequest from '../models/EchoRequest.js';
import cloudinary from '../config/cloudinary.js';
import { getRedis } from '../config/redis.js';
import { emitToSocketOrRoom } from '../utils/socketEmit.js';
import type { AppContext } from '../types.js';

// ─── GET /admin/stats ─────────────────────────────────────────────────────────
// Account-level numbers only. Message content is private and never exposed to admins.
export const getStats = async (c: AppContext) => {
    try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        // Online count comes from the User.isOnline flag (set by the socket server),
        // so it works even where Redis is unavailable (e.g. Cloudflare Workers).
        const [totalUsers, onlineNow, newLast30Days, googleUsers, emailUsers, admins, banned] = await Promise.all([
            User.countDocuments({}),
            User.countDocuments({ isOnline: true }),
            User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
            User.countDocuments({ provider: 'google' }),
            User.countDocuments({ provider: 'local' }),
            User.countDocuments({ isAdmin: true }),
            User.countDocuments({ isBanned: true }),
        ]);

        return c.json({ totalUsers, onlineNow, newLast30Days, googleUsers, emailUsers, admins, banned }, 200);
    } catch (err) {
        console.error('Admin stats error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── GET /admin/users ─────────────────────────────────────────────────────────
export const getAllUsers = async (c: AppContext) => {
    try {
        const page = Number(c.req.query('page') || '1');
        const limit = Number(c.req.query('limit') || '20');
        const search = c.req.query('search') || '';

        const query = search
            ? { $or: [{ username: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }] }
            : {};

        const users = await User.find(query)
            .select('-passwordHash -googleId')
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const total = await User.countDocuments(query);
        return c.json({ users, total, page, pages: Math.ceil(total / limit) }, 200);
    } catch (err) {
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── PUT /admin/user/:userId/ban ──────────────────────────────────────────────
export const banUser = async (c: AppContext) => {
    try {
        const userId = c.req.param('userId');
        const user = await User.findById(userId);
        if (!user) return c.json({ message: 'User not found.' }, 404);
        if (user.isAdmin) return c.json({ message: 'Cannot ban an admin.' }, 403);

        user.isBanned = !user.isBanned;
        await user.save();

        const redis = getRedis();
        const socketId = await redis.get(`user:${user._id}`);
        if (socketId && user.isBanned) {
            emitToSocketOrRoom(c, socketId, 'force-logout', { reason: 'Your account has been banned.' });
        }

        return c.json({ message: user.isBanned ? 'User banned.' : 'User unbanned.', user }, 200);
    } catch (err) {
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── DELETE /admin/user/:userId ───────────────────────────────────────────────
export const deleteUser = async (c: AppContext) => {
    try {
        const userId = c.req.param('userId');
        const user = await User.findById(userId);
        if (!user) return c.json({ message: 'User not found.' }, 404);
        if (user.isAdmin) return c.json({ message: 'Cannot delete an admin.' }, 403);

        if (user.avatarPublicId) await cloudinary.uploader.destroy(user.avatarPublicId);
        await User.findByIdAndDelete(user._id);
        await EchoRequest.deleteMany({ $or: [{ sender: user._id }, { receiver: user._id }] });

        return c.json({ message: 'User deleted.' }, 200);
    } catch (err) {
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── PUT /admin/user/:userId/make-admin ───────────────────────────────────────
export const makeAdmin = async (c: AppContext) => {
    try {
        const userId = c.req.param('userId');
        const user = await User.findByIdAndUpdate(userId, { isAdmin: true }, { new: true }).select('-passwordHash');
        if (!user) return c.json({ message: 'User not found.' }, 404);
        return c.json({ message: 'User promoted to admin.', user }, 200);
    } catch (err) {
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── PUT /admin/account ───────────────────────────────────────────────────────
// Lets the signed-in admin change their own username and/or password.
// Always requires the current password.
export const updateAdminAccount = async (c: AppContext) => {
    try {
        const { currentPassword, username, newPassword } = await c.req.json();
        const me = await User.findById(c.get('user')._id);
        if (!me) return c.json({ message: 'User not found.' }, 404);

        if (!me.passwordHash) {
            return c.json({ message: 'This account signs in with Google and has no password to verify.' }, 400);
        }
        if (!currentPassword || !(await bcrypt.compare(String(currentPassword), me.passwordHash))) {
            // 400, not 401: the frontend treats any 401 as "session expired" and logs out.
            return c.json({ message: 'Current password is incorrect.' }, 400);
        }

        let changed = false;

        if (username !== undefined && username !== null) {
            const nextUsername = String(username).trim().toLowerCase();
            if (nextUsername.length < 3 || nextUsername.length > 30) {
                return c.json({ message: 'Username must be 3-30 characters.' }, 400);
            }
            if (!/^[a-z0-9._-]+$/.test(nextUsername)) {
                return c.json({ message: 'Username can only contain letters, numbers, dots, dashes and underscores.' }, 400);
            }
            if (nextUsername !== me.username) {
                const taken = await User.exists({ username: nextUsername, _id: { $ne: me._id } });
                if (taken) return c.json({ message: 'That username is already taken.' }, 409);
                me.username = nextUsername;
                changed = true;
            }
        }

        if (newPassword) {
            if (String(newPassword).length < 6) {
                return c.json({ message: 'New password must be at least 6 characters.' }, 400);
            }
            me.passwordHash = await bcrypt.hash(String(newPassword), 12);
            changed = true;
        }

        if (!changed) return c.json({ message: 'Nothing to update.' }, 400);

        await me.save();
        const { passwordHash, ...safeUser } = me.toObject();
        return c.json({ message: 'Account updated.', user: safeUser }, 200);
    } catch (err) {
        console.error('Update admin account error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};
