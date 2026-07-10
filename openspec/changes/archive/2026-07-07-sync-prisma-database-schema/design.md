## Context

项目采用双轨数据库定义：

| 文件 | 用途 |
|------|------|
| `database/schema.sql` | Docker 首次建库 DDL |
| `backend/prisma/schema.prisma` | 运行时 ORM、索引声明 |
| `database/SCHEMA.md` | 人类可读文档 |

`SCHEMA.md` 已写「须同时更新 schema.sql 与 prisma」，但缺少 OpenSpec 级验收，且 `idx_transactions_user_deleted_date` 未写入 Prisma。

## Goals / Non-Goals

**Goals:**

- 补齐 `transactions` 复合索引的 Prisma 声明
- 将三文件同步写入 spec 与 cursor rule，后续变更可 checklist 自检

**Non-Goals:**

- 不引入 Prisma Migrate 替代 `database/migrations/`（保持现有 Docker + 手动 migration 流程）
- 不修改表结构或 API 行为
- 不重构现有 raw SQL 为 Prisma 查询

## Decisions

### 1. Prisma 索引声明

```prisma
@@index([user_id, deleted_at, transaction_date], map: "idx_transactions_user_deleted_date")
```

与 `schema.sql` 索引名一致，便于对照。

### 2. 三文件同步规则（以后每次 DB 变更）

| 变更类型 | schema.sql | schema.prisma | SCHEMA.md | migrations/ |
|----------|------------|---------------|-----------|-------------|
| 新表/新列 | ✅ | ✅ model 字段 | ✅ | ✅ 已有库升级 SQL |
| 新索引 | ✅ CREATE INDEX | ✅ @@index | ✅ 索引章节 | ✅ 可选 migration |
| 枚举变更 | ✅ | ✅ enum | ✅ | ✅ |

**顺序建议：** 先改 `schema.sql`（source of truth for Docker）→ 同步 `schema.prisma` → 更新 `SCHEMA.md` → 编写 migration SQL（若已有库需升级）。

### 3. 验收方式

- 实现任务包含一次 `schema.sql` 与 `schema.prisma` 索引/unique 对照（本变更仅发现 transactions 一处遗漏）
- 后续 OpenSpec 涉及 database/ 的 change，tasks 须含「Prisma 已同步」检查项

### 4. 应用索引到已有本地库

已有 Docker 数据卷若未执行 `001-add-transactions-composite-index.sql`，索引仍不存在。本变更只同步 Prisma **声明**，不自动跑 migration；开发者按需执行已有 migration 文件或 `prisma db push`（仅本地 dev）。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| Prisma db push 与 schema.sql 漂移 | spec 明确 schema.sql 为 Docker 初始化 source of truth |
| 双写维护成本 | cursor rule + OpenSpec checklist 降低遗漏概率 |

## Migration Plan

1. 更新 `schema.prisma`
2. 运行 `npx prisma generate` 验证 schema 合法
3. 已有库：文档提醒执行 `database/migrations/001-...sql`（如未执行）

## Open Questions

- （无）
