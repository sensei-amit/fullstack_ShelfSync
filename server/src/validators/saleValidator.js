import { z } from 'zod';
import { objectIdSchema } from './authValidator.js';

export const createSaleSchema = z.object({
  customerName: z.string().trim().max(100).optional().default('Walk-in Customer'),
  customerPhone: z.string().trim().max(20).optional().default(''),
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        sku: z.string().trim().optional().default(''),
        qty: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
        discountPercent: z.coerce.number().min(0).max(100).optional().default(0),
      })
    )
    .min(1, 'At least one item is required'),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'SPLIT']),
  paymentBreakdown: z
    .object({
      cash: z.coerce.number().min(0).optional().default(0),
      upi: z.coerce.number().min(0).optional().default(0),
      card: z.coerce.number().min(0).optional().default(0),
      amountTendered: z.coerce.number().min(0).optional().default(0),
    })
    .optional()
    .default({}),
});

export const salesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  from: z.string().trim().optional().default(''),
  to: z.string().trim().optional().default(''),
  paymentMethod: z.enum(['', 'CASH', 'UPI', 'CARD', 'SPLIT']).optional().default(''),
  search: z.string().trim().optional().default(''),
});
