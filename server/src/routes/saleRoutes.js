import express from 'express';
import { createSale, getSales, getSaleById } from '../controllers/saleController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { idParamSchema } from '../validators/authValidator.js';
import { createSaleSchema, salesQuerySchema } from '../validators/saleValidator.js';

const router = express.Router();

router.use(protect);

router.post('/', validate({ body: createSaleSchema }), createSale);
router.get('/', validate({ query: salesQuerySchema }), getSales);
router.get('/:id', validate({ params: idParamSchema }), getSaleById);

export default router;
