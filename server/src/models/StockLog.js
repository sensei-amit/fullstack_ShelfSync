import mongoose from 'mongoose';

const stockLogSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['SALE', 'RESTOCK', 'EXCEL_IMPORT', 'SUPPLIER_RETURN', 'DAMAGED', 'WRITE_OFF'],
    required: true,
  },
  changeQty: {
    type: Number,
    required: true,
  },
  previousQty: {
    type: Number,
    required: true,
    min: 0,
  },
  newQty: {
    type: Number,
    required: true,
    min: 0,
  },
  note: {
    type: String,
    trim: true,
    default: '',
  },
  referenceId: {
    type: String,
    trim: true,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

export default mongoose.model('StockLog', stockLogSchema);
