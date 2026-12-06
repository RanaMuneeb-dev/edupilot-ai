import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getLearningOverview,
  getTopicMasteries,
  getAdaptiveRecommendations,
  getLearningPath,
  getNotifications,
  markNotificationsRead,
} from '../controllers/learningController.js';

const router = Router();
router.use(requireAuth);

router.get('/overview', getLearningOverview);
router.get('/mastery', getTopicMasteries);
router.get('/recommendations', getAdaptiveRecommendations);
router.get('/path', getLearningPath);
router.get('/notifications', getNotifications);
router.patch('/notifications/read', markNotificationsRead);

export default router;
