import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const adapter = new PrismaMariaDb({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3307,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'accounting_tool',
  connectionLimit: 10,
});

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/** @deprecated 优先使用 prisma 模型 API；复杂统计查询可保留 $queryRaw */
export async function query<T = unknown>(sql: string, params?: unknown[]): Promise<T> {
  if (params?.length) {
    return prisma.$queryRawUnsafe(sql, ...params) as Promise<T>;
  }
  return prisma.$queryRawUnsafe(sql) as Promise<T>;
}

export default prisma;
