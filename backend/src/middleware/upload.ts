import cloudinary from '../config/cloudinary.js';
import { Readable } from 'stream';
import type { UploadApiOptions, UploadApiResponse } from 'cloudinary';
import type { AppContext } from '../types.js';

/** Text fields of a multipart (or JSON) request body. */
export type FormFields = Record<string, string | undefined>;

export interface UploadedFile {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
    size: number;
}

const ALLOWED_MIMETYPES = [
    'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif',
    'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mp4', 'audio/mpeg',
];

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

// Chat attachments accept any file type except programs and scripts that could run on a recipient's machine.
const BLOCKED_EXTENSIONS = new Set([
    'exe', 'msi', 'msp', 'bat', 'cmd', 'com', 'scr', 'pif', 'cpl', 'vbs', 'vbe', 'js', 'jse',
    'wsf', 'wsh', 'ps1', 'psm1', 'hta', 'lnk', 'reg', 'jar', 'dll', 'sys', 'appx', 'msix',
]);

/** A problem with the uploaded file itself; its message is safe to show the user. */
export class UploadError extends Error {}

export const fileExtension = (name: string) => {
    const dot = name.lastIndexOf('.');
    return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
};

interface ParseFileOptions {
    /** Accept any file type (chat attachments) instead of only images and audio. */
    anyType?: boolean;
}

/**
 * Parse a single file from a Hono multipart request.
 * Returns { buffer, mimetype, originalname, size } or null.
 */
export const parseFile = async (
    c: AppContext,
    fieldName = 'file',
    { anyType = false }: ParseFileOptions = {}
): Promise<{ body: FormFields; file: UploadedFile | null }> => {
    const contentType = c.req.header('content-type') || '';
    if (contentType.includes('application/json')) {
        try {
            const body = (await c.req.json()) as FormFields;
            return { body, file: null };
        } catch {
            return { body: {}, file: null };
        }
    }

    const parsed = await c.req.parseBody();
    const body: FormFields = {};
    for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string') body[k] = v;
    }
    const file = parsed[fieldName];

    if (!file || typeof file === 'string' || Array.isArray(file)) return { body, file: null };

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (anyType) {
        if (BLOCKED_EXTENSIONS.has(fileExtension(file.name))) {
            throw new UploadError('Programs and scripts can’t be sent for safety reasons.');
        }
    } else if (!ALLOWED_MIMETYPES.includes(file.type)) {
        throw new UploadError('Unsupported file type.');
    }

    if (buffer.length === 0) {
        throw new UploadError('The file is empty.');
    }

    if (buffer.length > MAX_FILE_SIZE) {
        throw new UploadError('File too large. Maximum size is 25MB.');
    }

    return {
        body,
        file: {
            buffer,
            mimetype: file.type || 'application/octet-stream',
            originalname: file.name,
            size: buffer.length,
        },
    };
};

/**
 * Upload buffer to Cloudinary.
 */
export const uploadToCloudinary = (buffer: Buffer, options: UploadApiOptions = {}): Promise<UploadApiResponse> => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
            if (error || !result) return reject(error ?? new Error('Upload failed.'));
            resolve(result);
        });
        const readable = new Readable();
        readable.push(buffer);
        readable.push(null);
        readable.pipe(stream);
    });
};
