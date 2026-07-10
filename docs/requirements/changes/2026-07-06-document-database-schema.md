# 数据库表结构文档

| 字段 | 值 |
|------|-----|
| **变更 ID** | `document-database-schema` |
| **归档日期** | 2026-07-06 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `database-schema-documentation` |

## 背景

已有 schema.sql 与 Prisma schema，但缺少面向开发者的中文表结构说明，新成员容易误解软删除、系统类目、家庭 scope 等设计细节。

## 变更内容

- 新增 `database/SCHEMA.md`：8 张表说明、字段释义、索引、ER 图
- 补充 UUID 主键、软删除、类目树、预算维度等设计说明
- README 增加数据库导读链接
- 不修改表结构与 API 行为

## 交付物

- `database/SCHEMA.md` 完整表结构文档
- `database-schema-documentation` OpenSpec 规格
- README 数据库章节更新

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | 无 API 行为变更 |
| frontend/ | 无变更 |
| database/ | SCHEMA.md；可选 schema.sql 注释 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-06-document-database-schema/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-06-document-database-schema/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-06-document-database-schema/tasks.md) |
