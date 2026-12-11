import { z } from 'zod';
import { objectIdSchema } from './authValidator.js';

export const VALID_TAX_RATES = [0, 5, 12, 18, 28];

const optionalExpirySchema = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? null : val),
  z.coerce.date({ invalid_type_error: 'Invalid expiry date' }).nullable()
);

const optionalSupplierSchema = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? null : val),
  objectIdSchema.nullable()
);

export const createProductSchema = z.object({
  sku: z.string().trim().min(2, 'SKU is required').max(64).toUpperCase(),
  barcode: z.string().trim().max(64).optional().or(z.literal('')),
  name: z.string().trim().min(2, 'Product name is required').max(140),
  category: z.string().trim().min(2, 'Category is required').max(64),
  supplierId: optionalSupplierSchema.optional().default(null),
  costPrice: z.coerce.number().min(0, 'Cost price cannot be negative'),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative'),
  taxRate: z.coerce
    .number()
    .refine((val) => VALID_TAX_RATES.includes(val), {
      message: 'Tax rate must be one of 0, 5, 12, 18, 28',
    })
    .default(0),
  stockQty: z.coerce.number().int().min(0, 'Stock quantity cannot be negative').default(0),
  minThreshold: z.coerce.number().int().min(0, 'Minimum threshold cannot be negative').default(5),
  batchNumber: z.string().trim().min(1).max(48).toUpperCase().optional().default('BATCH-01'),
  expiryDate: optionalExpirySchema.optional().default(null),
});

export const updateProductSchema = createProductSchema.partial();

export const productQuerySchema = z.object({
  search: z.string().trim().optional().default(''),
  category: z.string().trim().optional().default(''),
  filter: z.enum(['all', 'low_stock', 'expiring_soon', 'expired']).optional().default('all'),
  posMode: z.enum(['true', 'false']).optional().default('false'),
});

export const adjustStockSchema = z.object({
  type: z.enum(['RESTOCK', 'SUPPLIER_RETURN', 'DAMAGED', 'WRITE_OFF']),
  quantity: z.coerce.number().int().positive('Quantity must be greater than 0'),
  note: z.string().trim().max(240).optional().default(''),
});

export const excelRowSchema = z.object({
  sku: z.string().trim().min(1, 'SKU is required').max(64).toUpperCase(),
  barcode: z.string().trim().max(64).optional().default(''),
  name: z.string().trim().min(1, 'Name is required').max(140),
  category: z.string().trim().min(1, 'Category is required').max(64),
  costPrice: z.coerce.number().min(0, 'Cost price must be >= 0'),
  sellingPrice: z.coerce.number().min(0, 'Selling price must be >= 0'),
  taxRate: z.coerce
    .number()
    .default(0)
    .refine((val) => VALID_TAX_RATES.includes(val), {
      message: 'taxRate must be 0, 5, 12, 18, or 28',
    }),
  stockQty: z.coerce.number().int().min(0, 'stockQty must be >= 0'),
  minThreshold: z.coerce.number().int().min(0).default(5),
  batchNumber: z.string().trim().max(48).toUpperCase().optional().default('BATCH-01'),
  expiryDate: optionalExpirySchema.optional().default(null),
});
