import mongoose from 'mongoose';

export const MESSAGE_TYPES = ['text', 'image', 'voice', 'poll', 'video', 'file'] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

const messageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Conversation',
            required: true,
        },
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        type: {
            type: String,
            enum: MESSAGE_TYPES,
            default: 'text',
        },
        content: {
            type: String,
            default: '',
        },
        pollQuestion: {
            type: String,
            default: '',
        },
        pollOptions: [
            {
                text: { type: String, required: true },
                votes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
            }
        ],
        linkPreview: {
            title: { type: String, default: '' },
            description: { type: String, default: '' },
            image: { type: String, default: '' },
            url: { type: String, default: '' }
        },
        fileUrl: {
            type: String,
            default: '',
        },
        filePublicId: {
            type: String,
            default: '',
        },
        // Original name, size in bytes and MIME type of an attached file
        fileName: {
            type: String,
            default: '',
        },
        fileSize: {
            type: Number,
            default: 0,
        },
        fileMime: {
            type: String,
            default: '',
        },
        // One reaction per user; reacting again with the same emoji removes it
        reactions: [
            {
                _id: false,
                emoji: { type: String, required: true },
                user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            },
        ],
        seen: {
            type: Boolean,
            default: false,
        },
        seenAt: {
            type: Date,
            default: null,
        },
        deleted: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

export default mongoose.model('Message', messageSchema);
