/**

 * Prisma 客户端与 MySQL 连接。

 * 使用 @prisma/adapter-mariadb 连接 Docker MySQL（默认 localhost:3307）。

 * 开发环境单例挂 globalThis，避免 tsx 热重载重复创建连接。

 */

import { PrismaMariaDb } from '@prisma/adapter-mariadb';

import { PrismaClient } from '@prisma/client';

import { env } from './env.js';



const adapter = new PrismaMariaDb({

  host: env.DB_HOST,

  port: env.DB_PORT,

  user: env.DB_USER,

  password: env.DB_PASSWORD,

  database: env.DB_NAME,

  connectionLimit: env.isProd ? 10 : 10,

});



const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };



export const prisma =

  globalForPrisma.prisma ??

  new PrismaClient({

    adapter,

    log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],

  });



if (env.NODE_ENV !== 'production') {

  globalForPrisma.prisma = prisma;

}



/**

 * 原始 SQL 查询（参数化）。

 * 安全约定：sql 字符串 MUST NOT 拼接用户输入，参数通过 params 数组传入。

 * @deprecated 优先使用 prisma 模型 API

 */

export async function query<T = unknown>(sql: string, params?: unknown[]): Promise<T> {

  if (params?.length) {

    return prisma.$queryRawUnsafe(sql, ...params) as Promise<T>;

  }

  return prisma.$queryRawUnsafe(sql) as Promise<T>;

}



export default prisma;

