/**

 * Express 应用入口。

 * 职责：加载环境变量、初始化 RSA、挂载中间件与 /api 路由、预热数据库并监听端口。

 * 请求顺序：requestLogger → helmet → cors → rateLimit → json → 各业务路由 → errorHandler（必须最后）。

 */

import express from 'express';

import dotenv from 'dotenv';

import authRoutes from './routes/auth.js';

import transactionRoutes from './routes/transactions.js';

import categoryRoutes from './routes/categories.js';

import budgetRoutes from './routes/budgets.js';

import familyRoutes from './routes/families.js';

import reportRoutes from './routes/reports.js';
import aiRoutes from './routes/ai.js';

import { errorHandler } from './middleware/auth.js';

import { requestLogger } from './middleware/requestLogger.js';

import { initSystemCategories } from './scripts/initDb.js';

import { initPasswordCrypto } from './services/passwordCryptoService.js';

import { logger } from './utils/logger.js';

import prisma from './config/db.js';

import { env } from './config/env.js';

import {

  authLimiterRouter,

  corsMiddleware,

  createHelmetMiddleware,

  globalRateLimiter,

  aiRateLimiter,

} from './middleware/security.js';



dotenv.config();

initPasswordCrypto();



const app = express();

const PORT = env.PORT;



app.use(requestLogger);

app.use(createHelmetMiddleware());

app.use(corsMiddleware);

app.use(globalRateLimiter);

app.use(express.json({ limit: '1mb' }));



app.get('/api/health', (_req, res) => {

  res.json({ status: 'ok', message: 'AI智能记账 API 运行中' });

});



if (!env.isProd) {

  app.get('/api/debug/error', () => {

    throw new Error('debug error test');

  });

}



app.use('/api/auth', authLimiterRouter);

app.use('/api/auth', authRoutes);

app.use('/api/transactions', transactionRoutes);

app.use('/api/categories', categoryRoutes);

app.use('/api/budgets', budgetRoutes);

app.use('/api/families', familyRoutes);

app.use('/api/reports', reportRoutes);

app.use('/api/ai', aiRateLimiter, aiRoutes);



app.use(errorHandler);



async function start() {

  try {

    await prisma.$connect();

    await initSystemCategories();

    app.listen(PORT, () => {

      logger.info({ port: PORT, env: env.NODE_ENV }, 'Server started');

    });

  } catch (err) {

    logger.error({ err }, 'Failed to start');

    process.exit(1);

  }

}



start();

