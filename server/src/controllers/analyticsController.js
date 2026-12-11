import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import { asyncHandler } from '../middleware/errorMiddleware.js';

export const getOverview = asyncHandler(async (_req, res) => {
  const now = new Date();
  const soonCutoff = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [inventoryAgg, salesAgg] = await Promise.all([
    Product.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalItems: { $sum: 1 },
          totalUnits: { $sum: '$stockQty' },
          totalCostValuation: { $sum: { $multiply: ['$stockQty', '$costPrice'] } },
          totalRetailValuation: { $sum: { $multiply: ['$stockQty', '$sellingPrice'] } },
          lowStockCount: {
            $sum: { $cond: [{ $lte: ['$stockQty', '$minThreshold'] }, 1, 0] },
          },
          expiringSoonCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$expiryDate', null] },
                    { $gte: ['$expiryDate', now] },
                    { $lte: ['$expiryDate', soonCutoff] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          expiredCount: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ['$expiryDate', null] }, { $lt: ['$expiryDate', now] }] },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalItems: 1,
          totalUnits: 1,
          totalCostValuation: { $round: ['$totalCostValuation', 2] },
          totalRetailValuation: { $round: ['$totalRetailValuation', 2] },
          projectedProfit: {
            $round: [{ $subtract: ['$totalRetailValuation', '$totalCostValuation'] }, 2],
          },
          lowStockCount: 1,
          expiringSoonCount: 1,
          expiredCount: 1,
        },
      },
    ]),
    Sale.aggregate([
      {
        $facet: {
          orderTotals: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                grossRevenue: { $sum: '$grandTotal' },
                totalDiscount: { $sum: '$totalDiscount' },
                totalTax: { $sum: '$totalTax' },
              },
            },
          ],
          cogsTotals: [
            { $unwind: '$items' },
            {
              $group: {
                _id: null,
                totalCOGS: { $sum: { $multiply: ['$items.qty', '$items.unitCost'] } },
              },
            },
          ],
        },
      },
      {
        $project: {
          totalOrders: { $ifNull: [{ $arrayElemAt: ['$orderTotals.totalOrders', 0] }, 0] },
          grossRevenue: {
            $round: [{ $ifNull: [{ $arrayElemAt: ['$orderTotals.grossRevenue', 0] }, 0] }, 2],
          },
          totalDiscount: {
            $round: [{ $ifNull: [{ $arrayElemAt: ['$orderTotals.totalDiscount', 0] }, 0] }, 2],
          },
          totalTax: {
            $round: [{ $ifNull: [{ $arrayElemAt: ['$orderTotals.totalTax', 0] }, 0] }, 2],
          },
          totalCOGS: {
            $round: [{ $ifNull: [{ $arrayElemAt: ['$cogsTotals.totalCOGS', 0] }, 0] }, 2],
          },
        },
      },
      {
        $addFields: {
          netProfit: {
            $round: [
              { $subtract: [{ $subtract: ['$grossRevenue', '$totalCOGS'] }, '$totalDiscount'] },
              2,
            ],
          },
          profitMarginPct: {
            $cond: [
              { $gt: ['$grossRevenue', 0] },
              {
                $round: [
                  {
                    $multiply: [
                      {
                        $divide: [
                          { $subtract: [{ $subtract: ['$grossRevenue', '$totalCOGS'] }, '$totalDiscount'] },
                          '$grossRevenue',
                        ],
                      },
                      100,
                    ],
                  },
                  1,
                ],
              },
              0,
            ],
          },
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    inventory: inventoryAgg[0] || {
      totalItems: 0,
      totalUnits: 0,
      totalCostValuation: 0,
      totalRetailValuation: 0,
      projectedProfit: 0,
      lowStockCount: 0,
      expiringSoonCount: 0,
      expiredCount: 0,
    },
    sales: salesAgg[0] || {
      totalOrders: 0,
      grossRevenue: 0,
      totalDiscount: 0,
      totalTax: 0,
      totalCOGS: 0,
      netProfit: 0,
      profitMarginPct: 0,
    },
  });
});

export const getTrends = asyncHandler(async (req, res) => {
  const range = ['7d', '30d', '12m'].includes(req.query.range) ? req.query.range : '30d';
  const now = new Date();
  const startDate = new Date(now);
  let dateFormat = '%Y-%m-%d';

  if (range === '7d') {
    startDate.setDate(now.getDate() - 6);
    startDate.setHours(0, 0, 0, 0);
  } else if (range === '30d') {
    startDate.setDate(now.getDate() - 29);
    startDate.setHours(0, 0, 0, 0);
  } else {
    startDate.setMonth(now.getMonth() - 11);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
    dateFormat = '%Y-%m';
  }

  const trends = await Sale.aggregate([
    { $match: { createdAt: { $gte: startDate } } },
    {
      $addFields: {
        bucket: { $dateToString: { format: dateFormat, date: '$createdAt' } },
        orderCogs: {
          $reduce: {
            input: '$items',
            initialValue: 0,
            in: { $add: ['$$value', { $multiply: ['$$this.qty', '$$this.unitCost'] }] },
          },
        },
      },
    },
    {
      $group: {
        _id: '$bucket',
        revenue: { $sum: '$grandTotal' },
        cogs: { $sum: '$orderCogs' },
        discount: { $sum: '$totalDiscount' },
        orderCount: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        period: '$_id',
        revenue: { $round: ['$revenue', 2] },
        profit: { $round: [{ $subtract: [{ $subtract: ['$revenue', '$cogs'] }, '$discount'] }, 2] },
        orderCount: 1,
      },
    },
    { $sort: { period: 1 } },
  ]);

  res.json({ success: true, range, trends });
});

export const getTopProducts = asyncHandler(async (_req, res) => {
  const [result] = await Sale.aggregate([
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.productId',
        sku: { $first: '$items.sku' },
        name: { $first: '$items.name' },
        unitsSold: { $sum: '$items.qty' },
        totalRevenue: { $sum: '$items.lineTotal' },
      },
    },
    {
      $project: {
        _id: 0,
        productId: '$_id',
        sku: 1,
        name: 1,
        unitsSold: 1,
        totalRevenue: { $round: ['$totalRevenue', 2] },
      },
    },
    {
      $facet: {
        byUnits: [{ $sort: { unitsSold: -1 } }, { $limit: 5 }],
        byRevenue: [{ $sort: { totalRevenue: -1 } }, { $limit: 5 }],
      },
    },
  ]);

  res.json({
    success: true,
    byUnits: result?.byUnits || [],
    byRevenue: result?.byRevenue || [],
  });
});

export const getCategories = asyncHandler(async (_req, res) => {
  const categories = await Sale.aggregate([
    { $unwind: '$items' },
    {
      $lookup: {
        from: 'products',
        localField: 'items.productId',
        foreignField: '_id',
        as: 'productDoc',
      },
    },
    {
      $addFields: {
        category: {
          $ifNull: [{ $arrayElemAt: ['$productDoc.category', 0] }, 'Uncategorized'],
        },
        itemCost: { $multiply: ['$items.qty', '$items.unitCost'] },
      },
    },
    {
      $group: {
        _id: '$category',
        revenue: { $sum: '$items.lineTotal' },
        cogs: { $sum: '$itemCost' },
        discount: { $sum: '$items.discountAmount' },
        unitsSold: { $sum: '$items.qty' },
      },
    },
    {
      $project: {
        _id: 0,
        category: '$_id',
        revenue: { $round: ['$revenue', 2] },
        profit: { $round: [{ $subtract: [{ $subtract: ['$revenue', '$cogs'] }, '$discount'] }, 2] },
        unitsSold: 1,
        marginPct: {
          $cond: [
            { $gt: ['$revenue', 0] },
            {
              $round: [
                {
                  $multiply: [
                    {
                      $divide: [
                        { $subtract: [{ $subtract: ['$revenue', '$cogs'] }, '$discount'] },
                        '$revenue',
                      ],
                    },
                    100,
                  ],
                },
                1,
              ],
            },
            0,
          ],
        },
      },
    },
    { $sort: { revenue: -1 } },
  ]);

  res.json({ success: true, categories });
});

export const getDeadStock = asyncHandler(async (req, res) => {
  const days = Math.max(1, Math.min(365, Number.parseInt(req.query.days, 10) || 30));
  const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const deadStock = await Product.aggregate([
    { $match: { isActive: true, stockQty: { $gt: 0 } } },
    {
      $lookup: {
        from: 'sales',
        let: { pid: '$_id' },
        pipeline: [
          { $match: { createdAt: { $gte: cutoffDate } } },
          { $unwind: '$items' },
          { $match: { $expr: { $eq: ['$items.productId', '$$pid'] } } },
          { $limit: 1 },
        ],
        as: 'recentSales',
      },
    },
    { $match: { recentSales: { $size: 0 } } },
    {
      $project: {
        sku: 1,
        name: 1,
        category: 1,
        stockQty: 1,
        costPrice: 1,
        sellingPrice: 1,
        batchNumber: 1,
        expiryDate: 1,
        tiedUpCapital: { $round: [{ $multiply: ['$stockQty', '$costPrice'] }, 2] },
      },
    },
    { $sort: { tiedUpCapital: -1 } },
  ]);

  const totalTiedUpCapital = deadStock.reduce((acc, item) => acc + item.tiedUpCapital, 0);

  res.json({
    success: true,
    days,
    totalTiedUpCapital: Math.round(totalTiedUpCapital * 100) / 100,
    items: deadStock,
  });
});
