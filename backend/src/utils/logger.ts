import dotenv from 'dotenv';
import pino from 'pino';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const level = process.env.LOG_LEVEL || (isProd ? 'info' : 'debug');

export const logger = pino({
  level,
  redact: {
    paths: [
      'req.headers.authorization',
      'headers.authorization',
      'password',
      'encryptedPassword',
      'password_hash',
      'privacy_lock_hash',
    ],
    censor: '[Redacted]',
  },
  ...(isProd
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }),
});

export default logger;
