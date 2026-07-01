import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import transactionRoutes from './routes/transactions.js';
import categoryRoutes from './routes/categories.js';
import budgetRoutes from './routes/budgets.js';
import familyRoutes from './routes/families.js';
import reportRoutes from './routes/reports.js';
import { errorHandler } from './middleware/auth.js';
import { requestLogger } from './middleware/requestLogger.js';
import { initSystemCategories } from './scripts/initDb.js';
import { initPasswordCrypto } from './services/passwordCryptoService.js';
import { logger } from './utils/logger.js';

dotenv.config();
initPasswordCrypto();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(requestLogger);
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'AI智能记账 API 运行中' });
});

if (process.env.NODE_ENV !== 'production') {
  app.get('/api/debug/error', () => {
    throw new Error('debug error test');
  });
}

app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/families', familyRoutes);
app.use('/api/reports', reportRoutes);

app.use(errorHandler);

async function start() {
  try {
    await initSystemCategories();
    app.listen(PORT, () => {
      logger.info({ port: PORT }, '服务器已启动');
    });
  } catch (err) {
    logger.error({ err }, '启动失败');
    process.exit(1);
  }
}

start();
