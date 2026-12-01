import { Hono } from 'hono';
import { verifyToken } from '../middleware/verifyToken.js';
import {
    createMeeting, getMyMeetings, getMeeting, getMeetingToken, endMeeting,
} from '../controllers/meetController.js';
import type { AppEnv } from '../types.js';

const meet = new Hono<AppEnv>();

// Echo Meet requires a signed-in Echo account
meet.use('*', verifyToken);

meet.post('/', createMeeting);
meet.get('/', getMyMeetings);
meet.get('/:code', getMeeting);
meet.post('/:code/token', getMeetingToken);
meet.delete('/:code', endMeeting);

export default meet;
