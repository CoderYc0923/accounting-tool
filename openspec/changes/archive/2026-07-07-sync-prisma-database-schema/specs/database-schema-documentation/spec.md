# database-schema-documentation

## ADDED Requirements

### Requirement: Prisma schema 与 DDL 同步

项目 SHALL 在修改数据库表结构、索引或枚举时，**同时**更新以下三处并保持语义一致：

- `database/schema.sql`（Docker 初始化 DDL）
- `backend/prisma/schema.prisma`（ORM model、`@@index`、`@@unique`、enum）
- `database/SCHEMA.md`（中文文档与索引说明）

#### Scenario: 新增索引时 Prisma 同步

- **WHEN** 开发者在 `schema.sql` 中新增 `CREATE INDEX idx_example ON table(col1, col2)`
- **THEN** `schema.prisma` 对应 model 包含 `@@index([col1, col2], map: "idx_example")`
- **AND** `SCHEMA.md` 索引章节列出该索引及用途

#### Scenario: transactions 复合索引已对齐

- **WHEN** 对比 `schema.sql` 与 `schema.prisma` 中 `transactions` 表的索引
- **THEN** 两者均包含 `idx_transactions_user_deleted_date`（列：`user_id`, `deleted_at`, `transaction_date`）
- **AND** 索引名称一致

#### Scenario: 已有库升级路径

- **WHEN** 索引变更需应用到非空数据库
- **THEN** 项目提供 `database/migrations/` 下可执行的 ALTER/CREATE INDEX SQL
- **AND** 文档说明执行方式（不强制使用 Prisma Migrate）

### Requirement: 数据库变更开发 checklist

涉及 `database/` 或 `backend/prisma/` 的 OpenSpec 变更，tasks.md SHALL 包含「已同步 schema.sql、schema.prisma、SCHEMA.md」验证项。

#### Scenario: 变更 tasks 含同步检查

- **WHEN** 审查一个修改表结构的 OpenSpec change 的 tasks.md
- **THEN** 可找到 Prisma/schema 同步相关的完成项或验证项
