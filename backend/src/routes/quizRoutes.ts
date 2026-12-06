import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import {
  generateQuiz,
  listQuizzes,
  getQuizById,
  submitQuiz,
  getQuizHistory,
} from '../controllers/quizController.js';

const router = Router();
router.use(requireAuth);

router.post('/generate', aiLimiter, generateQuiz);
router.get('/history', getQuizHistory);
router.get('/', listQuizzes);
router.get('/:id', getQuizById);
router.post('/:id/submit', submitQuiz);

export default router;
