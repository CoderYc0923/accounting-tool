/**
 * 对已存在的 MySQL 8.x 执行 database/migrations/*.sql（按文件名排序）。
 * 支持 CREATE TABLE、CREATE INDEX、ALTER 等任意 DDL；通过 schema_migrations 追踪进度。
 * 执行结束后校验 Docker MySQL 容器与 schema 是否一致。
 *
 * 用法（在 backend/ 目录）:
 *   npm run db:migrate
 *
 * 路径：database/ 与 backend/ 同级，不依赖 process.cwd()。
 * 连接：读取 backend/.env 的 DB_*（mariadb 驱动兼容 MySQL 协议，与 Prisma adapter 一致）。
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mariadb from 'mariadb';
import dotenv from 'dotenv';
import { logger } from '../utils/logger.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(scriptDir, '../..');
const projectRoot = path.resolve(backendDir, '..');
const MIGRATIONS_DIR = path.join(projectRoot, 'database', 'migrations');
const DEFAULT_DOCKER_CONTAINER = 'accounting-tool-db';

dotenv.config({ path: path.join(backendDir, '.env') });

/** MySQL 常见「已存在」错误，migration 重复执行时可安全跳过 */
const IGNORABLE_ERROR_CODES = new Set([
  1050, // ER_TABLE_EXISTS_ERROR
  1061, // ER_DUP_KEYNAME — CREATE INDEX 索引名已存在
]);

interface ExpectedObjects {
  tables: string[];
  indexes: { name: string; table: string }[];
}

/** 去掉整行注释，保留 SQL 语句体 */
function stripLineComments(sql: string): string {
  return sql
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      return trimmed.length > 0 && !trimmed.startsWith('--');
    })
    .join('\n');
}

/**
 * 按分号拆成单条语句（本项目 migration 不含字符串内分号，足够安全）。
 * 支持多行 CREATE TABLE / CREATE INDEX。
 */
function parseStatements(sql: string): string[] {
  return stripLineComments(sql)
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** 从 migration SQL 提取期望存在的表与索引（用于事后校验） */
function extractExpectedObjects(sql: string): ExpectedObjects {
  const clean = stripLineComments(sql);
  const tables: string[] = [];
  const indexes: { name: string; table: string }[] = [];

  const tableRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?/gi;
  let match: RegExpExecArray | null;
  while ((match = tableRe.exec(clean)) !== null) {
    tables.push(match[1]);
  }

  const indexRe =
    /CREATE\s+(?:UNIQUE\s+)?INDEX\s+[`"']?(\w+)[`"']?\s+ON\s+[`"']?(\w+)[`"']?/gi;
  while ((match = indexRe.exec(clean)) !== null) {
    indexes.push({ name: match[1], table: match[2] });
  }

  return { tables, indexes };
}

function isLocalDockerTarget(host: string, port: number): boolean {
  return (host === 'localhost' || host === '127.0.0.1') && port === 3307;
}

/** 本地开发：确认 docker-compose 中的 MySQL 容器在运行 */
function verifyDockerMysqlContainer(containerName: string): void {
  try {
    const running = execSync(`docker inspect -f "{{.State.Running}}" ${containerName}`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();

    if (running !== 'true') {
      logger.error({ container: containerName }, 'Docker MySQL 容器未运行');
      process.exit(1);
    }

    logger.info({ container: containerName }, 'Docker MySQL 容器运行中');
  } catch {
    logger.error(
      { container: containerName },
      'Docker 校验失败：请确认 Docker 已启动且已执行 docker compose up -d db',
    );
    process.exit(1);
  }
}

async function ensureMigrationTable(conn: mariadb.Connection) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(64) PRIMARY KEY,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getAppliedMigrations(conn: mariadb.Connection): Promise<Set<string>> {
  const rows = (await conn.query('SELECT id FROM schema_migrations')) as { id: string }[];
  return new Set(rows.map((r) => r.id));
}

async function executeStatement(
  conn: mariadb.Connection,
  statement: string,
  fileName: string,
): Promise<void> {
  if (/^USE\s+\w+/i.test(statement)) {
    logger.debug({ file: fileName }, '跳过 USE（连接已指定 database）');
    return;
  }

  try {
    await conn.query(statement);
  } catch (err) {
    const code = (err as { errno?: number }).errno;
    const msg = (err as Error).message;
    if (code && IGNORABLE_ERROR_CODES.has(code)) {
      logger.warn({ code, file: fileName, sql: statement.slice(0, 80) }, '对象已存在，跳过');
      return;
    }
    logger.error({ file: fileName, sql: statement.slice(0, 200), err: msg }, '语句执行失败');
    throw err;
  }
}

async function runMigrationFile(conn: mariadb.Connection, filePath: string) {
  const sql = fs.readFileSync(filePath, 'utf-8');
  const statements = parseStatements(sql);

  if (statements.length === 0) {
    logger.warn({ file: path.basename(filePath) }, '文件无有效 SQL，跳过');
    return;
  }

  for (const statement of statements) {
    await executeStatement(conn, statement, path.basename(filePath));
  }
}

async function tableExists(
  conn: mariadb.Connection,
  database: string,
  table: string,
): Promise<boolean> {
  const rows = (await conn.query(
    `SELECT 1 AS ok FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? LIMIT 1`,
    [database, table],
  )) as unknown[];
  return rows.length > 0;
}

async function indexExists(
  conn: mariadb.Connection,
  database: string,
  table: string,
  indexName: string,
): Promise<boolean> {
  const rows = (await conn.query(
    `SELECT 1 AS ok FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
    [database, table, indexName],
  )) as unknown[];
  return rows.length > 0;
}

/**
 * 迁移完成后校验：schema_migrations 记录 + migration 中声明的表/索引在库中存在。
 */
async function verifySchemaAfterMigrate(
  conn: mariadb.Connection,
  database: string,
  files: string[],
): Promise<void> {
  const applied = await getAppliedMigrations(conn);
  const missingRecords = files.filter((f) => !applied.has(f));

  const expected: ExpectedObjects = { tables: [], indexes: [] };
  for (const file of files) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
    const obj = extractExpectedObjects(sql);
    expected.tables.push(...obj.tables);
    expected.indexes.push(...obj.indexes);
  }

  const missingTables: string[] = [];
  for (const table of [...new Set(expected.tables)]) {
    if (!(await tableExists(conn, database, table))) {
      missingTables.push(table);
    }
  }

  const missingIndexes: string[] = [];
  for (const idx of expected.indexes) {
    const key = `${idx.table}.${idx.name}`;
    if (!(await indexExists(conn, database, idx.table, idx.name))) {
      missingIndexes.push(key);
    }
  }

  logger.info(
    {
      migrationsApplied: applied.size,
      migrationsExpected: files.length,
      tablesChecked: expected.tables.length,
      indexesChecked: expected.indexes.length,
    },
    '开始 schema 校验…',
  );

  if (missingRecords.length > 0) {
    logger.error({ missingRecords }, 'schema_migrations 缺少记录');
    process.exit(1);
  }

  if (missingTables.length > 0) {
    logger.error({ missingTables, database }, '以下表在 MySQL 中不存在');
    process.exit(1);
  }

  if (missingIndexes.length > 0) {
    logger.error({ missingIndexes, database }, '以下索引在 MySQL 中不存在');
    process.exit(1);
  }

  logger.info(
    {
      database,
      migrations: files.length,
      tables: [...new Set(expected.tables)],
      indexes: expected.indexes.map((i) => `${i.table}.${i.name}`),
    },
    'Docker MySQL schema 校验通过',
  );
}

async function main() {
  const host = process.env.DB_HOST || 'localhost';
  const port = Number(process.env.DB_PORT || 3307);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'accounting_tool';
  const dockerContainer = process.env.DOCKER_MYSQL_CONTAINER || DEFAULT_DOCKER_CONTAINER;

  if (!fs.existsSync(MIGRATIONS_DIR)) {
    logger.error({ dir: MIGRATIONS_DIR }, 'migrations 目录不存在');
    process.exit(1);
  }

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    logger.info('没有 migration 文件');
    process.exit(0);
  }

  if (isLocalDockerTarget(host, port)) {
    verifyDockerMysqlContainer(dockerContainer);
  } else {
    logger.info({ host, port }, '非本地 Docker 端口，跳过容器校验');
  }

  logger.info({ dir: MIGRATIONS_DIR, database, host, port }, '连接 MySQL…');

  const conn = await mariadb.createConnection({
    host,
    port,
    user,
    password,
    database,
  });

  try {
    const versionRows = (await conn.query('SELECT VERSION() AS version')) as { version: string }[];
    logger.info({ version: versionRows[0]?.version, database }, 'MySQL 连接成功');

    await ensureMigrationTable(conn);
    const applied = await getAppliedMigrations(conn);

    let ran = 0;
    for (const file of files) {
      if (applied.has(file)) {
        logger.info({ file }, '已跳过（已执行）');
        continue;
      }

      const filePath = path.join(MIGRATIONS_DIR, file);
      logger.info({ file }, '执行 migration…');
      await runMigrationFile(conn, filePath);
      await conn.query('INSERT INTO schema_migrations (id) VALUES (?)', [file]);
      logger.info({ file, statements: parseStatements(fs.readFileSync(filePath, 'utf-8')).length }, '完成');
      ran++;
    }

    logger.info({ ran, total: files.length }, 'db:migrate 执行完成');

    await verifySchemaAfterMigrate(conn, database, files);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  logger.error({ err }, 'db:migrate 失败');
  process.exit(1);
});
