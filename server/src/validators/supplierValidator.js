import { z } from 'zod';

export const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(120),
  contactPerson: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().min(5, 'Phone number is required').max(24),
  email: z
    .string()
    .trim()
    .email('Invalid email')
    .toLowerCase()
    .optional()
    .or(z.literal(''))
    .default(''),
  gstNumber: z.string().trim().max(24).toUpperCase().optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
});

export const updateSupplierSchema = supplierSchema.partial();
