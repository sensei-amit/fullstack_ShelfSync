import express from 'express';
import { z } from 'zod';
import {
  getOverview,
  getTrends,
  getTopProducts,
  getCategories,
  getDeadStock,
} from '../controllers/analyticsController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const trendsQuerySchema = z.object({
  range: z.enum(['7d', '30d', '12m']).optional().default('30d'),
});

const deadStockQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional().default(30),
});

const router = express.Router();

router.use(protect, authorize('OWNER'));

router.get('/overview', getOverview);
router.get('/trends', validate({ query: trendsQuerySchema }), getTrends);
router.get('/top-products', getTopProducts);
router.get('/categories', getCategories);
router.get('/dead-stock', validate({ query: deadStockQuerySchema }), getDeadStock);

export default router;
