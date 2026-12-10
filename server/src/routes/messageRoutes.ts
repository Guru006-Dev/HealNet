import express from 'express';
import { validate, schemas } from '../middleware/validate.js';
import { sendMessage, getConversation, getConversationsList, getSuggestedUsers } from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', protect as any, validate(schemas.message) as any, sendMessage as any);
router.get('/conversations/list', protect as any, getConversationsList as any);
router.get('/suggested', protect as any, getSuggestedUsers as any);
router.get('/:userId', protect as any, getConversation as any);

export default router;
