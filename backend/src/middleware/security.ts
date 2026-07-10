/**
 * HTTP 安全中间件：helmet 响应头、CORS 白名单、分级 rate limit。
 * 挂载顺序：在 requestLogger 之后、路由之前。
 */
import cors from 'cors';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from '../config/env.js';

/** 全局限流：100 次 / 分钟 / IP */
export const globalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: '请求过于频繁，请稍后再试' },
});

/** 认证端点限流：5 次 / 15 分钟 / IP */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: '请求过于频繁，请稍后再试' },
});

export function createHelmetMiddleware() {
  if (env.isProd) {
    return helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
    });
  }
  return helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });
}

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (!origin || env.corsOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});

/** AI 端点限流：20 次 / 分钟 / IP */
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'AI 请求过于频繁，请稍后再试' },
});

/** 挂载到 /api/auth 的 login/register 前置限流 */
export const authLimiterRouter = Router();
authLimiterRouter.use('/login', authRateLimiter);
authLimiterRouter.use('/register', authRateLimiter);
