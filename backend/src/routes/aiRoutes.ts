import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import {
  getAiConfigurationStatus,
  listConversations,
  getConversationMessages,
  deleteConversation,
  chatWithTutor,
} from '../controllers/aiTutorController.js';

const router = Router();
router.use(requireAuth);

router.get('/status', getAiConfigurationStatus);
router.post('/chat', aiLimiter, chatWithTutor);
router.get('/conversations', listConversations);
router.get('/conversations/:id', getConversationMessages);
router.delete('/conversations/:id', deleteConversation);

export default router;
