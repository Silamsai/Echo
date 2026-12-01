import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';
import User from '../models/User.js';
import { parseFile, uploadToCloudinary, UploadError } from '../middleware/upload.js';
import type { UploadApiOptions } from 'cloudinary';
import type { MessageType } from '../models/Message.js';
import type { Types } from 'mongoose';
import { emitToSocketOrRoom } from '../utils/socketEmit.js';
import type { AppContext } from '../types.js';
import { errorMessage } from '../types.js';

// ─── GET /message/:conversationId ────────────────────────────────────────────
export const getMessages = async (c: AppContext) => {
    try {
        const conversationId = c.req.param('conversationId');
        const page = Number(c.req.query('page') || '1');
        const limit = Number(c.req.query('limit') || '50');
        const currentUser = c.get('user');

        const conversation = await Conversation.findById(conversationId);
        if (!conversation) return c.json({ message: 'Conversation not found.' }, 404);

        const isParticipant = conversation.participants.some(
            (p) => p.toString() === currentUser._id.toString()
        );
        if (!isParticipant) return c.json({ message: 'Access denied.' }, 403);

        const messages = await Message.find({ conversation: conversationId, deleted: false })
            .populate('sender', '_id username nickname avatar')
            .populate('reactions.user', '_id username nickname')
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        return c.json(messages.reverse(), 200);
    } catch (err) {
        console.error('Get messages error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── POST /message/upload ─────────────────────────────────────────────────────
// Voice notes, photos, videos and any other file. The server decides the message
// type from the file itself; only `voice` is taken from the client.
export const uploadFile = async (c: AppContext) => {
    try {
        let parsed;
        try {
            parsed = await parseFile(c, 'file', { anyType: true });
        } catch (err) {
            if (err instanceof UploadError) return c.json({ message: err.message }, 400);
            throw err;
        }
        const { body, file } = parsed;
        if (!file) return c.json({ message: 'No file provided.' }, 400);

        const { conversationId, type, caption } = body;
        if (!conversationId)
            return c.json({ message: 'conversationId is required.' }, 400);

        const currentUser = c.get('user');
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) return c.json({ message: 'Conversation not found.' }, 404);

        const isParticipant = conversation.participants.some(
            (p) => p.toString() === currentUser._id.toString()
        );
        if (!isParticipant) return c.json({ message: 'Access denied.' }, 403);

        if (!conversation.isGroup) {
            const otherParticipantId = conversation.participants.find(
                (p) => p.toString() !== currentUser._id.toString()
            );
            if (otherParticipantId) {
                const otherUser = await User.findById(otherParticipantId).select('blockedUsers');
                const currentUserFull = await User.findById(currentUser._id).select('blockedUsers');
                if (
                    otherUser?.blockedUsers?.includes(currentUser._id) ||
                    currentUserFull?.blockedUsers?.includes(otherParticipantId)
                ) {
                    return c.json({ message: 'Cannot upload files. You have blocked this user or they have blocked you.' }, 403);
                }
            }
        }

        const mime = file.mimetype.toLowerCase();
        let kind: 'voice' | 'image' | 'video' | 'file';
        if (type === 'voice') {
            if (!mime.startsWith('audio/')) return c.json({ message: 'Voice notes must be audio.' }, 400);
            kind = 'voice';
        } else if (mime.startsWith('image/') && mime !== 'image/svg+xml') {
            kind = 'image';
        } else if (mime.startsWith('video/')) {
            kind = 'video';
        } else {
            kind = 'file';
        }

        const uploadOptions: Record<typeof kind, UploadApiOptions> = {
            voice: { folder: 'echo/voice', resource_type: 'video' },
            image: { folder: 'echo/images', resource_type: 'image' },
            video: { folder: 'echo/videos', resource_type: 'video' },
            // raw keeps the bytes untouched; use_filename keeps the name and extension in the URL
            file: {
                folder: 'echo/files',
                resource_type: 'raw',
                use_filename: true,
                unique_filename: true,
                filename_override: file.originalname,
            },
        };

        let result;
        try {
            result = await uploadToCloudinary(file.buffer, uploadOptions[kind]);
        } catch (err) {
            console.error('Cloudinary upload error:', err);
            return c.json({ message: `Upload failed: ${errorMessage(err)}` }, 502);
        }

        const message = await Message.create({
            conversation: conversationId,
            sender: currentUser._id,
            type: kind,
            fileUrl: result.secure_url,
            filePublicId: result.public_id,
            fileName: kind === 'voice' ? '' : file.originalname.slice(0, 255),
            fileSize: file.size,
            fileMime: mime,
            content: kind === 'voice' ? '' : (caption || '').trim(),
        });

        await message.populate('sender', '_id username nickname avatar');

        await Conversation.findByIdAndUpdate(conversationId, {
            lastMessage: message._id,
            lastMessageAt: new Date(),
        });

        // Everyone in the conversation (groups included); the sender's own copy is de-duplicated by id.
        emitToSocketOrRoom(c, `conv_${conversationId}`, 'new-message', message);

        return c.json(message, 201);
    } catch (err) {
        console.error('Upload file error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── POST /message/:messageId/react ──────────────────────────────────────────
// Body: { emoji }. Each user has at most one reaction per message: the same emoji
// again removes it, a different one replaces it.
const EMOJI_PATTERN = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

export const reactToMessage = async (c: AppContext) => {
    try {
        const messageId = c.req.param('messageId');
        const { emoji } = (await c.req.json().catch(() => ({}))) as { emoji?: unknown };
        const currentUser = c.get('user');

        if (typeof emoji !== 'string' || !emoji || emoji.length > 32 || /\s/.test(emoji) || !EMOJI_PATTERN.test(emoji))
            return c.json({ message: 'Invalid emoji.' }, 400);

        const message = await Message.findById(messageId);
        if (!message || message.deleted) return c.json({ message: 'Message not found.' }, 404);

        const conversation = await Conversation.findById(message.conversation).select('participants');
        const isParticipant = conversation?.participants.some(
            (p) => p.toString() === currentUser._id.toString()
        );
        if (!isParticipant) return c.json({ message: 'Access denied.' }, 403);

        const userId = currentUser._id.toString();
        const existing = message.reactions.find((r) => r.user.toString() === userId);
        const others = message.reactions
            .filter((r) => r.user.toString() !== userId)
            .map((r) => ({ emoji: r.emoji, user: r.user }));
        message.set('reactions', existing?.emoji === emoji
            ? others
            : [...others, { emoji, user: currentUser._id }]);

        await message.save();
        await message.populate([
            { path: 'sender', select: '_id username nickname avatar' },
            { path: 'reactions.user', select: '_id username nickname' },
        ]);

        emitToSocketOrRoom(c, `conv_${message.conversation}`, 'message-updated', message);

        return c.json(message, 200);
    } catch (err) {
        console.error('React to message error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── DELETE /message/:messageId ───────────────────────────────────────────────
export const deleteMessage = async (c: AppContext) => {
    try {
        const messageId = c.req.param('messageId');
        const currentUser = c.get('user');

        const message = await Message.findById(messageId);
        if (!message) return c.json({ message: 'Message not found.' }, 404);
        if (message.sender.toString() !== currentUser._id.toString())
            return c.json({ message: 'Cannot delete someone else\'s message.' }, 403);

        message.deleted = true;
        message.content = '';
        message.set('reactions', []);
        await message.save();

        return c.json({ message: 'Message deleted.' }, 200);
    } catch (err) {
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── POST /message ────────────────────────────────────────────────────────────
export const sendMessage = async (c: AppContext) => {
    try {
        const body = await c.req.json();
        const { conversationId, content, type = 'text', pollQuestion, pollOptions } = body;
        const currentUser = c.get('user');

        if (!conversationId)
            return c.json({ message: 'Invalid message data.' }, 400);

        // Attachments (images, videos, files, voice) go through /message/upload
        if (type !== 'text' && type !== 'poll')
            return c.json({ message: 'Invalid message type.' }, 400);

        if (type !== 'poll' && !content?.trim())
            return c.json({ message: 'Invalid message data.' }, 400);

        const conversation = await Conversation.findById(conversationId);
        if (!conversation) return c.json({ message: 'Conversation not found.' }, 404);

        const isParticipant = conversation.participants.some(
            (p) => p.toString() === currentUser._id.toString()
        );
        if (!isParticipant) return c.json({ message: 'Access denied.' }, 403);

        // Check block relationships for single chats
        if (!conversation.isGroup) {
            const otherParticipantId = conversation.participants.find(
                (p) => p.toString() !== currentUser._id.toString()
            );
            if (otherParticipantId) {
                const otherUser = await User.findById(otherParticipantId).select('blockedUsers');
                const currentUserFull = await User.findById(currentUser._id).select('blockedUsers');
                if (
                    otherUser?.blockedUsers?.includes(currentUser._id) ||
                    currentUserFull?.blockedUsers?.includes(otherParticipantId)
                ) {
                    return c.json({ message: 'Cannot send message. You have blocked this user or they have blocked you.' }, 403);
                }
            }
        }

        const messageData: {
            conversation: string;
            sender: Types.ObjectId;
            type: MessageType;
            content: string;
            pollQuestion?: string;
            pollOptions?: { text: string; votes: Types.ObjectId[] }[];
            linkPreview?: { title: string; description: string; image: string; url: string };
        } = {
            conversation: conversationId,
            sender: currentUser._id,
            type,
            content: content ? content.trim() : '',
        };

        if (type === 'poll') {
            if (!pollQuestion || !Array.isArray(pollOptions) || pollOptions.length < 2) {
                return c.json({ message: 'Poll details are invalid.' }, 400);
            }
            messageData.pollQuestion = pollQuestion.trim();
            messageData.pollOptions = pollOptions.map((opt: string) => ({
                text: opt.trim(),
                votes: []
            }));
            messageData.content = pollQuestion.trim();
        }

        if (type === 'text' && content) {
            const urlMatch = content.match(/(https?:\/\/[^\s]+)/i);
            if (urlMatch) {
                const url = urlMatch[0];
                try {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 2500);
                    const res = await fetch(url, {
                        signal: controller.signal,
                        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
                    });
                    clearTimeout(timeoutId);

                    if (res.ok) {
                        const html = await res.text();
                        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
                        const title = titleMatch ? titleMatch[1].trim() : '';

                        const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
                            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
                        const ogTitle = ogTitleMatch ? ogTitleMatch[1] : '';

                        const ogDescMatch = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
                            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i);
                        const ogDesc = ogDescMatch ? ogDescMatch[1] : '';

                        const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
                            html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
                        const ogImg = ogImgMatch ? ogImgMatch[1] : '';

                        messageData.linkPreview = {
                            title: ogTitle || title || url,
                            description: ogDesc || '',
                            image: ogImg || '',
                            url,
                        };
                    }
                } catch (err) {
                    console.error('Metadata scraper error:', err);
                }
            }
        }

        // Save message
        const message = await Message.create(messageData);

        await message.populate('sender', '_id username nickname avatar');

        // Update conversation last message timestamp
        await Conversation.findByIdAndUpdate(conversationId, {
            lastMessage: message._id,
            lastMessageAt: new Date(),
        });

        // Broadcast to socket room
        emitToSocketOrRoom(c, `conv_${conversationId}`, 'new-message', message);

        return c.json(message, 201);
    } catch (err) {
        console.error('Send message error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};

// ─── POST /message/:messageId/vote ───────────────────────────────────────────
export const votePoll = async (c: AppContext) => {
    try {
        const messageId = c.req.param('messageId');
        const { optionId } = await c.req.json();
        const currentUser = c.get('user');

        const message = await Message.findById(messageId);
        if (!message || message.type !== 'poll') {
            return c.json({ message: 'Poll message not found.' }, 404);
        }

        const option = message.pollOptions.id(optionId);
        if (!option) return c.json({ message: 'Option not found.' }, 400);

        let previouslyVotedThisOption = false;
        message.pollOptions.forEach(opt => {
            const hasVote = opt.votes.some(v => v.toString() === currentUser._id.toString());
            if (opt._id.toString() === optionId && hasVote) {
                previouslyVotedThisOption = true;
            }
            opt.votes = opt.votes.filter(v => v.toString() !== currentUser._id.toString());
        });

        if (!previouslyVotedThisOption) {
            option.votes.push(currentUser._id);
        }

        await message.save();
        await message.populate('sender', '_id username nickname avatar');

        emitToSocketOrRoom(c, `conv_${message.conversation}`, 'poll-updated', message);

        return c.json(message, 200);
    } catch (err) {
        console.error('Vote poll error:', err);
        return c.json({ message: 'Server error.' }, 500);
    }
};
