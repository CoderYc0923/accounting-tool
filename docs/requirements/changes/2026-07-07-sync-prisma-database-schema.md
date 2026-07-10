# Prisma 与 DDL  schema 同步

| 字段 | 值 |
|------|-----|
| **变更 ID** | `sync-prisma-database-schema` |
| **归档日期** | 2026-07-07 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `database-schema-documentation`（MODIFIED） |

## 背景

`enterprise-production-foundation` 在 `schema.sql` 新增了 `idx_transactions_user_deleted_date`，但 `schema.prisma` 未同步。需要补齐遗漏，并将「数据库改动必须同步 Prisma」写入 OpenSpec 与开发规范。

## 变更内容

- `transactions` model 补充复合索引 `@@index([user_id, deleted_at, transaction_date])`
- 审计 schema.sql 与 schema.prisma 索引一致性
- 强化 SCHEMA.md、production-standards、database-schema-documentation spec 三文件同步要求

## 交付物

- 更新后的 `backend/prisma/schema.prisma`
- `database/SCHEMA.md` 维护约定（含 migrations 说明）
- `.cursor/rules/production-standards.mdc` 数据库 checklist
- README 数据库小节 Prisma 同步说明

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/prisma/ | 索引声明补齐 |
| database/ | SCHEMA.md 文档 |
| openspec/specs/ | database-schema-documentation 新增 Prisma 同步要求 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-07-sync-prisma-database-schema/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-07-sync-prisma-database-schema/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-07-sync-prisma-database-schema/tasks.md) |
