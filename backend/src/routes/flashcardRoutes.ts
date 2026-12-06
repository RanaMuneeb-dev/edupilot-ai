import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import {
  generateFlashcards,
  createFlashcard,
  listFlashcards,
  updateFlashcard,
  deleteFlashcard,
} from '../controllers/flashcardController.js';

const router = Router();
router.use(requireAuth);

router.post('/generate', aiLimiter, generateFlashcards);
router.post('/', createFlashcard);
router.get('/', listFlashcards);
router.patch('/:id', updateFlashcard);
router.delete('/:id', deleteFlashcard);

export default router;
