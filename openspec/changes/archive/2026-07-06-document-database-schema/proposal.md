## Why

项目已有 `database/schema.sql` 与 `backend/prisma/schema.prisma`，但缺少面向开发者的**中文表结构说明**：各表职责、字段含义、表间关系及设计取舍（如软删除、系统类目、家庭/个人账单 scope）无法快速查阅。新成员或 AI 生成代码时容易误解 `user_id` 可空、`budgets` 多态归属等细节。

## What Changes

- 新增 `database/SCHEMA.md`：8 张核心表的说明、字段释义、索引、外键与业务关联
- 文档内含 Mermaid ER 图与「典型查询链路」说明（登录 → 记账 → 报表）
- 补充设计说明：UUID 主键、软删除、类目二级树、预算按月维度、AI 学习规则等
- 在 `README.md` 增加「数据库与表结构」导读，链接至 `database/SCHEMA.md`
- 可选：在 `schema.sql` 表注释与 Prisma model 上方增加简短中文注释（与 SCHEMA.md 一致，不重复大段文字）
- **Non-Goals**：不修改表结构、不新增迁移、不改变 API 行为

## Capabilities

### New Capabilities

- `database-schema-documentation`：定义库表文档应覆盖的范围、格式与与 `schema.sql` / Prisma 保持一致的要求

### Modified Capabilities

- （无）

## Impact

- **database/**：新增 `SCHEMA.md`；可选微调 `schema.sql` 注释
- **backend/prisma/schema.prisma**：可选 model 级中文注释
- **README.md**：新增数据库导读小节
- **backend/src/** API 逻辑：无行为变更
