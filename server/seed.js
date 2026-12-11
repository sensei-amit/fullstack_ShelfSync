import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './src/config/db.js';
import User from './src/models/User.js';
import Supplier from './src/models/Supplier.js';
import Product from './src/models/Product.js';
import Sale from './src/models/Sale.js';
import StockLog from './src/models/StockLog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env') });

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const daysAgo = (days, hour = 14) => {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  d.setHours(hour, 25, 0, 0);
  return d;
};
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

async function seed() {
  await connectDB();

  // 1. Seed Users (idempotent)
  const ownerHash = await bcrypt.hash('Owner@123', 10);
  const cashierHash = await bcrypt.hash('Cashier@123', 10);

  const owner = await User.findOneAndUpdate(
    { email: 'owner@shelfsync.local' },
    {
      $setOnInsert: {
        name: 'Aarav Mehta',
        username: 'aarav_owner',
        email: 'owner@shelfsync.local',
        passwordHash: ownerHash,
        role: 'OWNER',
        isActive: true,
        isEmailVerified: true,
        authProviders: ['local'],
      },
    },
    { upsert: true, new: true }
  );

  const cashier = await User.findOneAndUpdate(
    { email: 'cashier@shelfsync.local' },
    {
      $setOnInsert: {
        name: 'Neha Sharma',
        username: 'neha_cashier',
        email: 'cashier@shelfsync.local',
        passwordHash: cashierHash,
        role: 'CASHIER',
        isActive: true,
        isEmailVerified: true,
        authProviders: ['local'],
      },
    },
    { upsert: true, new: true }
  );

  // 2. Seed Suppliers (idempotent by name)
  const supplierSpecs = [
    {
      name: 'MedCore Pharma Distributors',
      contactPerson: 'Dr. Rohan Kulkarni',
      phone: '+91 98201 44510',
      email: 'orders@medcorepharma.in',
      gstNumber: '27AABCM1234F1Z5',
      address: 'Plot 14, MIDC Pharma Park, Pune',
    },
    {
      name: 'FreshBean Roasters & Dairy',
      contactPerson: 'Kabir Malhotra',
      phone: '+91 98112 77890',
      email: 'dispatch@freshbean.in',
      gstNumber: '07AAACF5678G1Z2',
      address: '22 Okhla Industrial Estate, New Delhi',
    },
    {
      name: 'Metro Retail Wholesale',
      contactPerson: 'Priya Nair',
      phone: '+91 98450 33120',
      email: 'supply@metroretail.in',
      gstNumber: '29AABCM9012H1Z8',
      address: '45 Peenya Trade Hub, Bengaluru',
    },
  ];

  const suppliers = [];
  for (const spec of supplierSpecs) {
    const doc = await Supplier.findOneAndUpdate(
      { name: spec.name },
      { $setOnInsert: spec },
      { upsert: true, new: true }
    );
    suppliers.push(doc);
  }

  const [pharmaSup, cafeSup, retailSup] = suppliers;

  // 3. Seed 25 Products (Pharmacy, Café, Retail; FEFO multi-batch, expiring <15d, expired, low-stock, dead-stock)
  const productSpecs = [
    // Pharmacy (FEFO multi-batch & near-expiry)
    {
      sku: 'PH-AMX500-A',
      barcode: '8901001000011',
      name: 'Amoxicillin 500mg Capsules (10s)',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 52,
      sellingPrice: 88,
      taxRate: 12,
      stockQty: 18,
      minThreshold: 12,
      batchNumber: 'AMX-26A',
      expiryDate: daysFromNow(10),
    },
    {
      sku: 'PH-AMX500-B',
      barcode: '8901001000012',
      name: 'Amoxicillin 500mg Capsules (10s)',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 54,
      sellingPrice: 88,
      taxRate: 12,
      stockQty: 65,
      minThreshold: 15,
      batchNumber: 'AMX-26B',
      expiryDate: daysFromNow(210),
    },
    {
      sku: 'PH-PCM650-A',
      barcode: '8901001000021',
      name: 'Paracetamol 650mg Tablets (15s)',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 18,
      sellingPrice: 32,
      taxRate: 5,
      stockQty: 14,
      minThreshold: 20, // Low stock
      batchNumber: 'PCM-26A',
      expiryDate: daysFromNow(13),
    },
    {
      sku: 'PH-PCM650-B',
      barcode: '8901001000022',
      name: 'Paracetamol 650mg Tablets (15s)',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 18,
      sellingPrice: 32,
      taxRate: 5,
      stockQty: 110,
      minThreshold: 20,
      batchNumber: 'PCM-26B',
      expiryDate: daysFromNow(320),
    },
    {
      sku: 'PH-ORS-01',
      barcode: '8901001000031',
      name: 'Electral ORS Powder Sachet 21.8g',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 12,
      sellingPrice: 22,
      taxRate: 5,
      stockQty: 95,
      minThreshold: 25,
      batchNumber: 'ORS-114',
      expiryDate: daysFromNow(180),
    },
    {
      sku: 'PH-VITC-01',
      barcode: '8901001000041',
      name: 'Vitamin C Chewable 500mg (15s)',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 34,
      sellingPrice: 60,
      taxRate: 12,
      stockQty: 8,
      minThreshold: 12, // Low stock
      batchNumber: 'VTC-088',
      expiryDate: daysFromNow(95),
    },
    {
      sku: 'PH-COUGH-EXP',
      barcode: '8901001000051',
      name: 'Herbal Cough Syrup 100ml',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 65,
      sellingPrice: 115,
      taxRate: 12,
      stockQty: 6,
      minThreshold: 10,
      batchNumber: 'SYR-OLD',
      expiryDate: daysFromNow(-5), // Expired for checkout guard demo
    },
    {
      sku: 'PH-BAND-01',
      barcode: '8901001000061',
      name: 'Waterproof Adhesive Bandages (20s)',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 28,
      sellingPrice: 55,
      taxRate: 12,
      stockQty: 42,
      minThreshold: 10,
      batchNumber: 'BND-402',
      expiryDate: daysFromNow(420),
    },
    {
      sku: 'PH-THERM-DS',
      barcode: '8901001000071',
      name: 'Infrared Forehead Thermometer',
      category: 'Pharmacy',
      supplierId: pharmaSup._id,
      costPrice: 890,
      sellingPrice: 1450,
      taxRate: 18,
      stockQty: 9,
      minThreshold: 3,
      batchNumber: 'THM-99',
      expiryDate: null, // Dead stock candidate
    },

    // Café
    {
      sku: 'CF-ESP-250',
      barcode: '8902001000011',
      name: 'Single-Origin Arabica Espresso 250g',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 240,
      sellingPrice: 420,
      taxRate: 5,
      stockQty: 38,
      minThreshold: 10,
      batchNumber: 'ESP-12A',
      expiryDate: daysFromNow(120),
    },
    {
      sku: 'CF-OAT-1L-A',
      barcode: '8902001000021',
      name: 'Barista Oat Milk 1L Carton',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 165,
      sellingPrice: 245,
      taxRate: 5,
      stockQty: 7,
      minThreshold: 10, // Low stock + near expiry
      batchNumber: 'OAT-DEC1',
      expiryDate: daysFromNow(9),
    },
    {
      sku: 'CF-OAT-1L-B',
      barcode: '8902001000022',
      name: 'Barista Oat Milk 1L Carton',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 165,
      sellingPrice: 245,
      taxRate: 5,
      stockQty: 30,
      minThreshold: 10,
      batchNumber: 'OAT-DEC2',
      expiryDate: daysFromNow(75),
    },
    {
      sku: 'CF-CROIS-01',
      barcode: '8902001000031',
      name: 'French Butter Croissant',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 48,
      sellingPrice: 120,
      taxRate: 5,
      stockQty: 22,
      minThreshold: 8,
      batchNumber: 'CRS-TODAY',
      expiryDate: daysFromNow(3),
    },
    {
      sku: 'CF-MATCHA-50',
      barcode: '8902001000041',
      name: 'Ceremonial Matcha Tin 50g',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 460,
      sellingPrice: 790,
      taxRate: 12,
      stockQty: 12,
      minThreshold: 4,
      batchNumber: 'MTC-021',
      expiryDate: daysFromNow(190), // Dead stock candidate
    },
    {
      sku: 'CF-COLDBREW',
      barcode: '8902001000051',
      name: 'Vanilla Cold Brew Bottle 250ml',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 72,
      sellingPrice: 150,
      taxRate: 12,
      stockQty: 44,
      minThreshold: 12,
      batchNumber: 'CBW-44',
      expiryDate: daysFromNow(22),
    },
    {
      sku: 'CF-MUFFIN-CH',
      barcode: '8902001000061',
      name: 'Double Chocolate Muffin',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 42,
      sellingPrice: 110,
      taxRate: 5,
      stockQty: 5,
      minThreshold: 8, // Low stock
      batchNumber: 'MUF-21',
      expiryDate: daysFromNow(4),
    },
    {
      sku: 'CF-SYRUP-HZ',
      barcode: '8902001000071',
      name: 'Roasted Hazelnut Syrup 750ml',
      category: 'Café',
      supplierId: cafeSup._id,
      costPrice: 310,
      sellingPrice: 540,
      taxRate: 18,
      stockQty: 14,
      minThreshold: 5,
      batchNumber: 'SYR-HZ9',
      expiryDate: daysFromNow(280),
    },

    // Retail
    {
      sku: 'RT-WATER-1L',
      barcode: '8903001000011',
      name: 'Himalayan Sparkling Water 1L',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 32,
      sellingPrice: 65,
      taxRate: 18,
      stockQty: 84,
      minThreshold: 20,
      batchNumber: 'WAT-01',
      expiryDate: daysFromNow(240),
    },
    {
      sku: 'RT-CHOC-85',
      barcode: '8903001000021',
      name: '70% Dark Artisanal Chocolate Bar 85g',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 95,
      sellingPrice: 175,
      taxRate: 18,
      stockQty: 36,
      minThreshold: 10,
      batchNumber: 'CHC-85B',
      expiryDate: daysFromNow(140),
    },
    {
      sku: 'RT-GRANOLA-400',
      barcode: '8903001000031',
      name: 'Honey Almond Granola Pack 400g',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 160,
      sellingPrice: 285,
      taxRate: 12,
      stockQty: 6,
      minThreshold: 8, // Low stock
      batchNumber: 'GRN-18',
      expiryDate: daysFromNow(14),
    },
    {
      sku: 'RT-SANITIZER',
      barcode: '8903001000041',
      name: 'Pocket Hand Sanitizer 100ml',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 28,
      sellingPrice: 55,
      taxRate: 18,
      stockQty: 50,
      minThreshold: 15,
      batchNumber: 'SAN-77',
      expiryDate: daysFromNow(360),
    },
    {
      sku: 'RT-TOTE-CANV',
      barcode: '8903001000051',
      name: 'Reusable Heavy Canvas Tote Bag',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 110,
      sellingPrice: 220,
      taxRate: 5,
      stockQty: 26,
      minThreshold: 6,
      batchNumber: 'TOT-01',
      expiryDate: null,
    },
    {
      sku: 'RT-USBC-2M',
      barcode: '8903001000061',
      name: 'Braided USB-C Fast Cable 2m',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 140,
      sellingPrice: 349,
      taxRate: 18,
      stockQty: 19,
      minThreshold: 5,
      batchNumber: 'USB-2M',
      expiryDate: null,
    },
    {
      sku: 'RT-CANDLE-DS',
      barcode: '8903001000071',
      name: 'Cedarwood Soy Wax Candle 220g',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 290,
      sellingPrice: 580,
      taxRate: 18,
      stockQty: 15,
      minThreshold: 4,
      batchNumber: 'CND-04',
      expiryDate: null, // Dead stock candidate
    },
    {
      sku: 'RT-TISSUE-BX',
      barcode: '8903001000081',
      name: 'Ultra-Soft Facial Tissue Box (200 Pulls)',
      category: 'Retail',
      supplierId: retailSup._id,
      costPrice: 44,
      sellingPrice: 85,
      taxRate: 12,
      stockQty: 4,
      minThreshold: 12, // Low stock
      batchNumber: 'TIS-30',
      expiryDate: null,
    },
  ];

  const productsBySku = new Map();
  for (const spec of productSpecs) {
    let doc = await Product.findOne({ sku: spec.sku });
    if (!doc) {
      doc = await Product.create(spec);
      await StockLog.create({
        productId: doc._id,
        userId: owner._id,
        type: 'RESTOCK',
        changeQty: doc.stockQty,
        previousQty: 0,
        newQty: doc.stockQty,
        note: 'Seed initial inventory batch',
        referenceId: doc.sku,
      });
    }
    productsBySku.set(doc.sku, doc);
  }

  // 4. Seed 15 Historical Sales spread over last 14 days (idempotent check)
  const existingSeedSales = await Sale.countDocuments({
    invoiceNumber: { $regex: '^INV-SEED-' },
  });

  if (existingSeedSales === 0) {
    const saleTemplates = [
      { daysAgo: 13, method: 'UPI', who: cashier, lines: [['CF-ESP-250', 2, 0], ['CF-CROIS-01', 3, 0]] },
      { daysAgo: 12, method: 'CASH', who: cashier, lines: [['PH-ORS-01', 4, 0], ['PH-PCM650-B', 2, 0]] },
      { daysAgo: 11, method: 'CARD', who: owner, lines: [['RT-USBC-2M', 1, 0], ['RT-WATER-1L', 3, 0]] },
      { daysAgo: 10, method: 'UPI', who: cashier, lines: [['CF-COLDBREW', 3, 5], ['CF-MUFFIN-CH', 2, 0]] },
      { daysAgo: 9, method: 'SPLIT', who: cashier, lines: [['PH-AMX500-B', 2, 0], ['PH-BAND-01', 1, 0]] },
      { daysAgo: 8, method: 'CASH', who: cashier, lines: [['RT-CHOC-85', 2, 0], ['CF-CROIS-01', 2, 0]] },
      { daysAgo: 7, method: 'UPI', who: owner, lines: [['CF-SYRUP-HZ', 1, 0], ['CF-OAT-1L-B', 2, 0]] },
      { daysAgo: 6, method: 'CARD', who: cashier, lines: [['PH-PCM650-B', 5, 0], ['PH-VITC-01', 2, 10]] },
      { daysAgo: 5, method: 'UPI', who: cashier, lines: [['RT-WATER-1L', 6, 0], ['RT-TOTE-CANV', 1, 0]] },
      { daysAgo: 4, method: 'CASH', who: cashier, lines: [['CF-ESP-250', 1, 0], ['CF-COLDBREW', 4, 0]] },
      { daysAgo: 3, method: 'SPLIT', who: owner, lines: [['PH-ORS-01', 5, 0], ['RT-SANITIZER', 3, 0]] },
      { daysAgo: 2, method: 'UPI', who: cashier, lines: [['CF-CROIS-01', 4, 0], ['CF-OAT-1L-B', 1, 0], ['RT-CHOC-85', 2, 0]] },
      { daysAgo: 1, method: 'CARD', who: cashier, lines: [['RT-USBC-2M', 2, 5], ['PH-BAND-01', 2, 0]] },
      { daysAgo: 1, method: 'CASH', who: owner, lines: [['PH-AMX500-B', 3, 0], ['PH-PCM650-B', 3, 0]] },
      { daysAgo: 0, method: 'UPI', who: cashier, lines: [['CF-COLDBREW', 2, 0], ['CF-CROIS-01', 2, 0], ['RT-WATER-1L', 2, 0]] },
    ];

    const salesDocs = [];
    const logDocs = [];

    saleTemplates.forEach((tpl, idx) => {
      const createdAt = daysAgo(tpl.daysAgo, 10 + (idx % 9));
      const ymd = createdAt.toISOString().slice(0, 10).replace(/-/g, '');
      const invoiceNumber = `INV-SEED-${ymd}-${String(idx + 1).padStart(4, '0')}`;

      let subtotal = 0;
      let totalDiscount = 0;
      let totalTax = 0;
      const items = [];

      for (const [sku, qty, discountPercent] of tpl.lines) {
        const prod = productsBySku.get(sku);
        if (!prod) continue;
        const gross = round2(prod.sellingPrice * qty);
        const discountAmount = round2(gross * (discountPercent / 100));
        const taxable = round2(gross - discountAmount);
        const taxAmount = round2(taxable * (prod.taxRate / 100));
        const lineTotal = round2(taxable + taxAmount);

        subtotal = round2(subtotal + gross);
        totalDiscount = round2(totalDiscount + discountAmount);
        totalTax = round2(totalTax + taxAmount);

        items.push({
          productId: prod._id,
          name: prod.name,
          sku: prod.sku,
          batchNumber: prod.batchNumber,
          qty,
          unitCost: prod.costPrice,
          unitPrice: prod.sellingPrice,
          discountPercent,
          discountAmount,
          taxRate: prod.taxRate,
          taxAmount,
          lineTotal,
        });

        logDocs.push({
          productId: prod._id,
          userId: tpl.who._id,
          type: 'SALE',
          changeQty: -qty,
          previousQty: prod.stockQty + qty,
          newQty: prod.stockQty,
          note: `Historical seed sale (${tpl.method})`,
          referenceId: invoiceNumber,
          createdAt,
        });
      }

      const grandTotal = round2(subtotal - totalDiscount + totalTax);
      const breakdown = { cash: 0, upi: 0, card: 0, amountTendered: grandTotal, changeReturned: 0 };

      if (tpl.method === 'CASH') {
        breakdown.cash = grandTotal;
        breakdown.amountTendered = Math.ceil(grandTotal / 50) * 50;
        breakdown.changeReturned = round2(breakdown.amountTendered - grandTotal);
      } else if (tpl.method === 'UPI') {
        breakdown.upi = grandTotal;
      } else if (tpl.method === 'CARD') {
        breakdown.card = grandTotal;
      } else {
        breakdown.cash = round2(grandTotal / 2);
        breakdown.upi = round2(grandTotal - breakdown.cash);
      }

      salesDocs.push({
        invoiceNumber,
        cashierId: tpl.who._id,
        customerName: idx % 3 === 0 ? 'Walk-in Customer' : `Regular Guest #${idx + 1}`,
        customerPhone: '',
        items,
        subtotal,
        totalDiscount,
        totalTax,
        grandTotal,
        paymentMethod: tpl.method,
        paymentBreakdown: breakdown,
        createdAt,
      });
    });

    await Sale.insertMany(salesDocs);
    await StockLog.insertMany(logDocs);
  }

  console.log('[ShelfSync Seed] Completed successfully.');
  console.log('  Owner:   owner@shelfsync.local / Owner@123');
  console.log('  Cashier: cashier@shelfsync.local / Cashier@123');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('[ShelfSync Seed Error]', err);
  await mongoose.disconnect();
  process.exit(1);
});
