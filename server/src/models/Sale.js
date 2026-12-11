import mongoose from 'mongoose';

const saleItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    batchNumber: { type: String, default: 'BATCH-01' },
    qty: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema({
  invoiceNumber: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  cashierId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  customerName: {
    type: String,
    trim: true,
    default: 'Walk-in Customer',
  },
  customerPhone: {
    type: String,
    trim: true,
    default: '',
  },
  items: {
    type: [saleItemSchema],
    required: true,
    validate: [(arr) => arr.length > 0, 'Sale must contain at least one item'],
  },
  subtotal: { type: Number, required: true, min: 0 },
  totalDiscount: { type: Number, default: 0, min: 0 },
  totalTax: { type: Number, required: true, min: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  paymentMethod: {
    type: String,
    enum: ['CASH', 'UPI', 'CARD', 'SPLIT'],
    required: true,
  },
  paymentBreakdown: {
    cash: { type: Number, default: 0, min: 0 },
    upi: { type: Number, default: 0, min: 0 },
    card: { type: Number, default: 0, min: 0 },
    amountTendered: { type: Number, default: 0, min: 0 },
    changeReturned: { type: Number, default: 0, min: 0 },
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

export default mongoose.model('Sale', saleSchema);
