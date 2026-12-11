import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import authRoutes, { userRouter } from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import saleRoutes from './routes/saleRoutes.js';
import excelRoutes from './routes/excelRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import supplierRoutes from './routes/supplierRoutes.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { connectDB } from './config/db.js';

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const shelfSyncVercelOrigin = /^https:\/\/fullstackshelfsync[a-z0-9-]*\.vercel\.app$/i;

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  })
);
app.use(
  cors({
    origin(origin, callback) {
      const normalized = origin?.replace(/\/+$/, '');
      if (!normalized || allowedOrigins.includes(normalized) || shelfSyncVercelOrigin.test(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'shelfsync-api' });
});

if (process.env.VERCEL) {
  app.use('/api', async (_req, _res, next) => {
    try {
      await connectDB();
      next();
    } catch (err) {
      next(err);
    }
  });
}

app.use('/api/auth', authRoutes);
app.use('/api/users', userRouter);
app.use('/api/products', productRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/excel', excelRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/suppliers', supplierRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
