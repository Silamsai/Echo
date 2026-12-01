import jwt, { type JwtPayload } from 'jsonwebtoken';
import { errorMessage } from '../types.js';
import User from '../models/User.js';
import type { AppContext } from '../types.js';
import type { Next } from 'hono';

/**
 * Hono middleware: Verifies JWT Bearer token.
 * Sets c.set('user', user) for downstream handlers.
 */
export const verifyToken = async (c: AppContext, next: Next) => {
    try {
        const authHeader = c.req.header('Authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return c.json({ message: 'No token provided.' }, 401);
        }
        const token = authHeader.split(' ')[1];
        if (!c.env?.JWT_SECRET) {
            return c.json({ message: 'Auth is not configured.' }, 500);
        }
        const decoded = jwt.verify(token, c.env.JWT_SECRET) as JwtPayload & { userId?: string };
        if (!decoded?.userId) {
            return c.json({ message: 'Invalid or expired token.' }, 401);
        }

        // lean() avoids Mongoose document serialization crashes on Workers
        const user = await User.findById(decoded.userId).select('-passwordHash').lean();
        if (!user) return c.json({ message: 'User not found.' }, 401);
        if (user.isBanned) return c.json({ message: 'Account is banned.' }, 403);

        c.set('user', user);
        await next();
    } catch (err) {
        console.error('verifyToken error:', errorMessage(err));
        return c.json({ message: 'Invalid or expired token.' }, 401);
    }
};

/**
 * Hono middleware: Verifies user is admin.
 * Must be used after verifyToken.
 */
export const verifyAdmin = async (c: AppContext, next: Next) => {
    const user = c.get('user');
    if (!user?.isAdmin) {
        return c.json({ message: 'Admin access required.' }, 403);
    }
    await next();
};
