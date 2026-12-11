import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import { verifyEmailTransport } from './utils/emailService.js';
import app from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PORT = Number(process.env.PORT) || 5000;

async function bootstrap() {
  await connectDB();
  await verifyEmailTransport();
  app.listen(PORT, () => {
    console.log(`[ShelfSync API] Server running on http://localhost:${PORT}`);
  });
}

bootstrap();
