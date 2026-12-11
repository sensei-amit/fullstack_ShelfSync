import express from 'express';
import {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} from '../controllers/supplierController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { idParamSchema } from '../validators/authValidator.js';
import { supplierSchema, updateSupplierSchema } from '../validators/supplierValidator.js';

const router = express.Router();

router.use(protect, authorize('OWNER'));

router.get('/', getSuppliers);
router.post('/', validate({ body: supplierSchema }), createSupplier);
router.put(
  '/:id',
  validate({ params: idParamSchema, body: updateSupplierSchema }),
  updateSupplier
);
router.delete('/:id', validate({ params: idParamSchema }), deleteSupplier);

export default router;
