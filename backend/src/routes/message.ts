import { Hono } from 'hono';
import { verifyToken } from '../middleware/verifyToken.js';
import { getMessages, uploadFile, deleteMessage, sendMessage, votePoll, reactToMessage } from '../controllers/messageController.js';
import type { AppEnv } from '../types.js';

const message = new Hono<AppEnv>();

message.get('/:conversationId', verifyToken, getMessages);
message.post('/', verifyToken, sendMessage);
message.post('/upload', verifyToken, uploadFile);
message.post('/:messageId/vote', verifyToken, votePoll);
message.post('/:messageId/react', verifyToken, reactToMessage);
message.delete('/:messageId', verifyToken, deleteMessage);

export default message;
