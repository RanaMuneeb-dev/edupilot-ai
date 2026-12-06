import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getAnalyticsOverview,
  getAnalyticsPerformance,
  getAnalyticsActivity,
} from '../controllers/analyticsController.js';

const router = Router();
router.use(requireAuth);

router.get('/overview', getAnalyticsOverview);
router.get('/performance', getAnalyticsPerformance);
router.get('/activity', getAnalyticsActivity);

export default router;
