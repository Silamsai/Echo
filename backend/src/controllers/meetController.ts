import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import Meeting from '../models/Meeting.js';
import { errorMessage } from '../types.js';
import type { AppContext } from '../types.js';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const CODE_PATTERN = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

// Meeting code in the familiar "abc-defg-hij" shape
const generateCode = () => {
    const bytes = new Uint8Array(10);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (b) => LETTERS[b % LETTERS.length]).join('');
    return `${chars.slice(0, 3)}-${chars.slice(3, 7)}-${chars.slice(7, 10)}`;
};

const normalizeCode = (raw: string | undefined) => String(raw || '').trim().toLowerCase();

const roomNameFor = (code: string) => `echo_meet_${code}`;

interface MeetingLike {
    _id: unknown;
    code: string;
    title?: string | null;
    host: unknown;
    isActive?: boolean | null;
    endedAt?: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
}

const hostId = (host: unknown): string =>
    String(host && typeof host === 'object' && '_id' in host ? (host as { _id: unknown })._id : host);

const serialize = (m: MeetingLike, userId: unknown) => ({
    _id: m._id,
    code: m.code,
    title: m.title,
    host: m.host,
    isHost: hostId(m.host) === String(userId),
    isActive: m.isActive,
    endedAt: m.endedAt,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
});

// POST /meet — create a new meeting
export const createMeeting = async (c: AppContext) => {
    try {
        const user = c.get('user');
        const body = await c.req.json().catch(() => ({}));
        const title = String(body.title || '').trim().slice(0, 80);

        let meeting;
        for (let attempt = 0; attempt < 5 && !meeting; attempt++) {
            try {
                meeting = await Meeting.create({
                    code: generateCode(),
                    title,
                    host: user._id,
                    participants: [user._id],
                });
            } catch (err) {
                if ((err as { code?: number })?.code !== 11000) throw err; // retry only on duplicate code
            }
        }
        if (!meeting) return c.json({ message: 'Could not create meeting. Try again.' }, 500);

        await meeting.populate('host', 'username nickname avatar');
        return c.json({ meeting: serialize(meeting.toObject(), user._id) }, 201);
    } catch (err) {
        console.error('createMeeting error:', err);
        return c.json({ message: 'Failed to create meeting.' }, 500);
    }
};

// GET /meet — meetings I hosted or joined, newest first
export const getMyMeetings = async (c: AppContext) => {
    try {
        const user = c.get('user');
        const meetings = await Meeting.find({
            $or: [{ host: user._id }, { participants: user._id }],
        })
            .sort({ updatedAt: -1 })
            .limit(20)
            .populate('host', 'username nickname avatar')
            .lean();
        return c.json(meetings.map((m) => serialize(m, user._id)));
    } catch (err) {
        console.error('getMyMeetings error:', err);
        return c.json({ message: 'Failed to load meetings.' }, 500);
    }
};

// GET /meet/:code — meeting details (used by the pre-join screen)
export const getMeeting = async (c: AppContext) => {
    try {
        const user = c.get('user');
        const code = normalizeCode(c.req.param('code'));
        if (!CODE_PATTERN.test(code)) return c.json({ message: 'Invalid meeting code.' }, 400);

        const meeting = await Meeting.findOne({ code }).populate('host', 'username nickname avatar').lean();
        if (!meeting) return c.json({ message: 'Meeting not found.' }, 404);

        return c.json({ meeting: serialize(meeting, user._id) });
    } catch (err) {
        console.error('getMeeting error:', err);
        return c.json({ message: 'Failed to load meeting.' }, 500);
    }
};

// POST /meet/:code/token — LiveKit access token for this meeting's room
export const getMeetingToken = async (c: AppContext) => {
    try {
        const user = c.get('user');
        const code = normalizeCode(c.req.param('code'));
        if (!CODE_PATTERN.test(code)) return c.json({ message: 'Invalid meeting code.' }, 400);

        const { LIVEKIT_API_KEY: apiKey, LIVEKIT_API_SECRET: apiSecret, LIVEKIT_URL: url } = c.env;
        if (!apiKey || !apiSecret || !url) {
            return c.json({ message: 'Video meetings are not configured on the server.' }, 500);
        }

        const meeting = await Meeting.findOne({ code });
        if (!meeting) return c.json({ message: 'Meeting not found.' }, 404);
        if (!meeting.isActive) return c.json({ message: 'This meeting has ended.' }, 410);

        const isHost = String(meeting.host) === String(user._id);

        // Remember who joined (for their "recent meetings" list)
        await Meeting.updateOne({ _id: meeting._id }, { $addToSet: { participants: user._id } });

        const at = new AccessToken(apiKey, apiSecret, {
            identity: user._id.toString(),
            name: user.nickname || user.username,
            metadata: JSON.stringify({ avatar: user.avatar || '', username: user.username, isHost }),
            ttl: '4h',
        });
        at.addGrant({
            roomJoin: true,
            room: roomNameFor(code),
            canPublish: true,
            canSubscribe: true,
            canPublishData: true,
            roomAdmin: isHost,
        });

        return c.json({ token: await at.toJwt(), url, isHost });
    } catch (err) {
        console.error('getMeetingToken error:', err);
        return c.json({ message: 'Failed to join meeting.' }, 500);
    }
};

// DELETE /meet/:code — host ends the meeting so nobody else can join
export const endMeeting = async (c: AppContext) => {
    try {
        const user = c.get('user');
        const code = normalizeCode(c.req.param('code'));
        const meeting = await Meeting.findOne({ code });
        if (!meeting) return c.json({ message: 'Meeting not found.' }, 404);
        if (String(meeting.host) !== String(user._id)) {
            return c.json({ message: 'Only the host can end this meeting.' }, 403);
        }
        meeting.isActive = false;
        meeting.endedAt = new Date();
        await meeting.save();

        // Close the LiveKit room so everyone still connected is disconnected
        const { LIVEKIT_API_KEY: apiKey, LIVEKIT_API_SECRET: apiSecret, LIVEKIT_URL: url } = c.env;
        if (apiKey && apiSecret && url) {
            try {
                const host = url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
                await new RoomServiceClient(host, apiKey, apiSecret).deleteRoom(roomNameFor(code));
            } catch (err) {
                // Room may already be empty/closed — the meeting is still marked ended
                console.warn('endMeeting: could not close LiveKit room:', errorMessage(err));
            }
        }

        return c.json({ message: 'Meeting ended.' });
    } catch (err) {
        console.error('endMeeting error:', err);
        return c.json({ message: 'Failed to end meeting.' }, 500);
    }
};
