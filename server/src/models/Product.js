import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    barcode: {
      type: String,
      trim: true,
      default: undefined,
      index: { sparse: true },
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      index: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      index: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    costPrice: {
      type: Number,
      required: true,
      min: [0, 'Cost price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: true,
      min: [0, 'Selling price cannot be negative'],
    },
    taxRate: {
      type: Number,
      enum: [0, 5, 12, 18, 28],
      default: 0,
    },
    stockQty: {
      type: Number,
      required: true,
      min: [0, 'Stock quantity cannot be negative'],
      default: 0,
    },
    minThreshold: {
      type: Number,
      required: true,
      min: [0, 'Minimum threshold cannot be negative'],
      default: 5,
    },
    batchNumber: {
      type: String,
      uppercase: true,
      trim: true,
      default: 'BATCH-01',
    },
    expiryDate: {
      type: Date,
      default: null,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, expiryDate: 1 });
productSchema.index({ stockQty: 1, minThreshold: 1 });

export default mongoose.model('Product', productSchema);
