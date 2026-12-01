import mongoose from 'mongoose';

// An Echo Meet video meeting, joinable by anyone signed in who has the link/code.
const meetingSchema = new mongoose.Schema(
    {
        // Public meeting code, e.g. "abc-defg-hij"
        code: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        title: {
            type: String,
            default: '',
            trim: true,
            maxlength: 80,
        },
        host: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        // Users who have joined at least once (for "recent meetings")
        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
            },
        ],
        isActive: {
            type: Boolean,
            default: true,
        },
        endedAt: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

const Meeting = mongoose.models.Meeting || mongoose.model('Meeting', meetingSchema);

export default Meeting;
