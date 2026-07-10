/**

 * 认证与全局错误中间件。

 * authMiddleware：校验 Authorization Bearer JWT，将 userId 写入 req。

 * errorHandler：记录未捕获异常，生产环境不向客户端泄露内部错误详情。

 */

import { Request, Response, NextFunction } from 'express';

import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';

import { logger } from '../utils/logger.js';



export interface AuthRequest extends Request {

  userId?: string;

}



/** 需登录的路由前置中间件；失败返回 401 */

export function authMiddleware(

  req: AuthRequest,

  res: Response,

  next: NextFunction

) {

  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {

    return res.status(401).json({ message: '未登录' });

  }

  try {

    const token = header.slice(7);

    const payload = jwt.verify(token, env.jwtSecret) as {

      userId: string;

    };

    req.userId = payload.userId;

    next();

  } catch {

    return res.status(401).json({ message: '登录已过期' });

  }

}



/** Express 四参数错误中间件，须挂在所有路由之后 */

export function errorHandler(

  err: Error,

  req: Request,

  res: Response,

  _next: NextFunction

) {

  const reqId = (req as Request & { id?: string }).id;

  logger.error({ err, reqId }, 'Unhandled error');

  res.status(500).json({

    message: env.isProd ? '服务器错误' : err.message || '服务器错误',

  });

}

