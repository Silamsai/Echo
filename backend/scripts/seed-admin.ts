/**
 * Create (or reset) the Echo admin account in MongoDB.
 *
 *   npm run seed:admin                      -> username "admin", password "admin@123"
 *   npm run seed:admin -- <user> <password> -> custom credentials
 *
 * Reads MONGO_URI from backend/.env or backend/.dev.vars.
 * The password is stored as a bcrypt hash, never in plain text.
 */
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/models/User.js';

const loadEnvFile = (file: string) => {
    const full = path.resolve(process.cwd(), file);
    if (!fs.existsSync(full)) return;
    for (const line of fs.readFileSync(full, 'utf-8').split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const [key, ...rest] = trimmed.split('=');
        const val = rest.join('=').trim().replace(/^["']|["']$/g, '');
        if (key && val && !process.env[key.trim()]) process.env[key.trim()] = val;
    }
};

loadEnvFile('.dev.vars');
loadEnvFile('.env');

const username = (process.argv[2] || 'admin').toLowerCase().trim();
const password = process.argv[3] || 'admin@123';
const email = process.env.ADMIN_EMAIL || 'admin@echo.com';

if (!process.env.MONGO_URI) {
    console.error('❌ MONGO_URI is not set (.env or .dev.vars).');
    process.exit(1);
}

try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    const passwordHash = await bcrypt.hash(password, 12);

    let user = await User.findOne({ $or: [{ username }, { email }] });
    if (user) {
        user.username = username;
        user.passwordHash = passwordHash;
        user.provider = 'local';
        user.isAdmin = true;
        user.isVerified = true;
        user.isBanned = false;
        if (!user.nickname) user.nickname = 'System Admin';
        await user.save();
        console.log(`✅ Updated existing account "${username}" (${user.email}) as admin with new password.`);
    } else {
        user = await User.create({
            username,
            email,
            nickname: 'System Admin',
            passwordHash,
            provider: 'local',
            isVerified: true,
            isAdmin: true,
        });
        console.log(`✅ Created admin account "${username}" (${email}).`);
    }
} catch (err) {
    console.error('❌ Failed to seed admin:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
