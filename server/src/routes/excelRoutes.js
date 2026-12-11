import express from 'express';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import {
  importExcel,
  downloadTemplate,
  exportInventory,
  exportLowStock,
  exportSales,
} from '../controllers/excelController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { AppError } from '../middleware/errorMiddleware.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ext === '.xlsx' || ext === '.xls') {
      return cb(null, true);
    }
    return cb(new AppError('Only .xlsx or .xls Excel workbooks are allowed', 400));
  },
});

const salesExportQuerySchema = z.object({
  from: z.string().trim().optional().default(''),
  to: z.string().trim().optional().default(''),
});

const importBodySchema = z.object({
  mode: z.enum(['INSERT_ONLY', 'UPSERT']).optional().default('UPSERT'),
});

const router = express.Router();

router.use(protect, authorize('OWNER'));

router.post(
  '/import',
  upload.single('file'),
  validate({ body: importBodySchema }),
  importExcel
);
router.get('/template', downloadTemplate);
router.get('/export/inventory', exportInventory);
router.get('/export/low-stock', exportLowStock);
router.get('/export/sales', validate({ query: salesExportQuerySchema }), exportSales);

export default router;
