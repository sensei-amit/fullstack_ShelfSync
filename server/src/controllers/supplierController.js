import Supplier from '../models/Supplier.js';
import Product from '../models/Product.js';
import { AppError, asyncHandler } from '../middleware/errorMiddleware.js';

export const getSuppliers = asyncHandler(async (_req, res) => {
  const suppliers = await Supplier.find().sort({ name: 1 }).lean();
  res.json({ success: true, suppliers });
});

export const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.create(req.body);
  res.status(201).json({ success: true, supplier });
});

export const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!supplier) {
    throw new AppError('Supplier not found', 404);
  }
  res.json({ success: true, supplier });
});

export const deleteSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) {
    throw new AppError('Supplier not found', 404);
  }

  await Product.updateMany({ supplierId: supplier._id }, { $set: { supplierId: null } });
  await supplier.deleteOne();

  res.json({ success: true, message: 'Supplier deleted' });
});
