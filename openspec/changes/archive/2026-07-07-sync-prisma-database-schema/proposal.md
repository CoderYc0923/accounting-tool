## Why

`enterprise-production-foundation` 已在 `database/schema.sql` 新增复合索引 `idx_transactions_user_deleted_date`，但 `backend/prisma/schema.prisma` 未同步，违反项目「DDL 与 Prisma 双写」约定。需要在补齐遗漏的同时，将「数据库改动必须同步 Prisma」写入 OpenSpec 规格与开发规范，避免后续再出现漂移。

## What Changes

- 在 `schema.prisma` 的 `transactions` model 补充 `@@index([user_id, deleted_at, transaction_date])`
- 审计 `schema.sql` 与 `schema.prisma` 现有索引/约束，确认无其他遗漏
- 更新 `database-schema-documentation` spec：数据库结构变更 MUST 同步三处（`schema.sql`、`schema.prisma`、`SCHEMA.md`）
- 更新 `.cursor/rules/production-standards.mdc` 与 `database/SCHEMA.md` 维护约定，明确 Prisma `@@index` / `@@unique` 写法
- 可选：README 数据库小节补充「Prisma 同步检查清单」

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `database-schema-documentation`：新增 Prisma schema 与 DDL 同步的强制要求及验收场景

## Impact

- **backend/prisma/schema.prisma**：补充 transactions 复合索引
- **database/SCHEMA.md**：强化维护约定（三文件同步）
- **openspec/specs/database-schema-documentation/**：delta spec 归档后合并
- **.cursor/rules/production-standards.mdc**：数据库变更 checklist
- **database/**：无新表结构变更（仅 Prisma 声明对齐已有 DDL）
