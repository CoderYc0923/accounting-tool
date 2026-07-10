/**
 * 结构化日志（Pino）。
 * 开发：主进程 sync pretty 输出到 stdout；生产：单行 JSON 便于采集。
 * 敏感字段（password、Authorization 等）通过 redact 脱敏。
 */
import dotenv from 'dotenv';
import pino from 'pino';
import pinoPretty from 'pino-pretty';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const level = process.env.LOG_LEVEL || (isProd ? 'info' : 'debug');
const useColor =
  process.stdout.isTTY &&
  process.env.NO_COLOR === undefined &&
  (process.platform !== 'win32' || process.env.LOG_COLOR === 'true');

const options = {
  level,
  redact: {
    paths: [
      'req.headers.authorization',
      'headers.authorization',
      'password',
      'encryptedPassword',
      'password_hash',
      'privacy_lock_hash',
      'apiKey',
      'encrypted_key',
      'ZHIPU_API_KEY',
      'AI_KEY_ENCRYPTION_SECRET',
    ],
    censor: '[Redacted]',
  },
};

export const logger = isProd
  ? pino(options)
  : pino(
      options,
      pinoPretty({
        colorize: useColor,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
        destination: process.stdout,
      }),
    );

export default logger;
