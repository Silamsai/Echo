import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Types } from 'mongoose';
import type { Env } from '../types.js';

interface TokenUser {
    _id: Types.ObjectId | string;
    username: string;
    email: string;
    isAdmin?: boolean | null;
}

const generateToken = (user: TokenUser, env: Env): string => {
    if (!env.JWT_SECRET) throw new Error('JWT_SECRET is not configured.');
    return jwt.sign(
        {
            userId: String(user._id),
            username: user.username,
            email: user.email,
            isAdmin: !!user.isAdmin,
        },
        env.JWT_SECRET,
        { expiresIn: (env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'] }
    );
};

export default generateToken;
