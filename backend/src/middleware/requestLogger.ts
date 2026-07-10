/**
 * HTTP 访问日志中间件（pino-http）。
 * 记录 method、url、status、耗时；响应头回写 X-Request-Id 便于前后端联调。
 * Authorization 头在日志中脱敏。
 */
import { randomUUID } from 'crypto';
import pinoHttp from 'pino-http';
import type { IncomingMessage, ServerResponse } from 'http';
import { logger } from '../utils/logger.js';

function maskAuthorization(value: string | string[] | undefined): string | undefined {
  if (!value) return undefined;
  const header = Array.isArray(value) ? value[0] : value;
  if (header.startsWith('Bearer ')) return 'Bearer ***';
  return '***';
}

export const requestLogger = pinoHttp({
  logger,
  genReqId(req: IncomingMessage, res: ServerResponse) {
    const existing = req.headers['x-request-id'];
    const id = typeof existing === 'string' && existing.length > 0 ? existing : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url,
        remoteAddress: req.remoteAddress,
        remotePort: req.remotePort,
        headers: {
          ...req.headers,
          authorization: maskAuthorization(req.headers.authorization),
        },
      };
    },
  },
  customLogLevel(_req, res, err) {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
});
