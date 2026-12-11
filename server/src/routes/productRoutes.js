import express from 'express';
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  getProductLogs,
} from '../controllers/productController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { idParamSchema } from '../validators/authValidator.js';
import {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  adjustStockSchema,
} from '../validators/productValidator.js';

const router = express.Router();

router.use(protect);

router.get('/', validate({ query: productQuerySchema }), getProducts);
router.post('/', authorize('OWNER'), validate({ body: createProductSchema }), createProduct);
router.put(
  '/:id',
  authorize('OWNER'),
  validate({ params: idParamSchema, body: updateProductSchema }),
  updateProduct
);
router.delete('/:id', authorize('OWNER'), validate({ params: idParamSchema }), deleteProduct);
router.post(
  '/:id/adjust-stock',
  authorize('OWNER'),
  validate({ params: idParamSchema, body: adjustStockSchema }),
  adjustStock
);
router.get('/:id/logs', validate({ params: idParamSchema }), getProductLogs);

export default router;
