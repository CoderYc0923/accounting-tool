## 1. Prisma 索引同步（backend/）

- [x] 1.1 `schema.prisma` → `transactions` 增加 `@@index([user_id, deleted_at, transaction_date], map: "idx_transactions_user_deleted_date")`
- [x] 1.2 对照 `schema.sql` 与 `schema.prisma`：确认全部 `@@index` / `@@unique` 与 DDL 一致（记录对照结果，无其他遗漏）
- [x] 1.3 运行 `cd backend && npx prisma generate` 验证 schema 合法

## 2. 文档与规范（database/ + rules）

- [x] 2.1 更新 `database/SCHEMA.md`「结构定义来源」：明确三文件同步顺序与 migrations 说明
- [x] 2.2 更新 `.cursor/rules/production-standards.mdc`：数据库变更必须同步 schema.sql + schema.prisma + SCHEMA.md
- [x] 2.3 README 数据库小节补充一句 Prisma 同步约定（可选，若已有 SCHEMA.md 链接则加 checklist 即可）

## 3. 验证

- [x] 3.1 `schema.prisma` 与 `schema.sql` 中 transactions 索引列表一致
- [x] 3.2 OpenSpec delta spec 归档后合并至 `openspec/specs/database-schema-documentation/`

### 索引对照记录（1.2）

`schema.sql` 显式业务索引 ↔ `schema.prisma`：

| schema.sql | schema.prisma | 状态 |
|------------|---------------|------|
| idx_transactions_user_date | transactions @@index | ✅ |
| idx_transactions_user_deleted_date | transactions @@index | ✅（本次补齐） |
| idx_transactions_family | transactions @@index | ✅ |
| idx_budgets_user_month | budgets @@index | ✅ |
| idx_ai_rules_user | ai_learning_rules @@index | ✅ |
| uk_family_user | family_members @@unique | ✅ |

Prisma 另含外键关联索引（如 category_id、user_id），为 introspection 产物，与 MySQL FK 一致，无需写入 schema.sql。
