# database-schema-documentation

## ADDED Requirements

### Requirement: 库表结构主文档

项目 SHALL 提供 `database/SCHEMA.md`，用中文说明 MySQL 库 `accounting_tool` 中全部 8 张业务表：`users`、`categories`、`transactions`、`budgets`、`families`、`family_members`、`ai_learning_rules`、`backups`。

#### Scenario: 开发者查阅表职责

- **WHEN** 开发者打开 `database/SCHEMA.md`
- **THEN** 可在文档中找到每张表的职责说明与主要字段释义
- **AND** 文档包含 Mermaid 或等价的 ER 关系图

#### Scenario: 与 DDL 一致

- **WHEN** 对比 `database/schema.sql` 与 `database/SCHEMA.md`
- **THEN** 表名、字段名、枚举值与 DDL 一致
- **AND** 若存在差异，以 `schema.sql` 为准并在文档中标注同步责任

### Requirement: 核心设计说明

`database/SCHEMA.md` SHALL 说明以下设计要点：

- 主键使用 UUID 字符串（VARCHAR(36)）
- `transactions.deleted_at` 软删除语义及查询约定
- `categories` 二级树与 `is_system` 系统预设类目
- `transactions.scope`（personal/family）与 `family_id` 的关系
- `budgets.month` 按月维度及 user/family/category 三种预算粒度

#### Scenario: 理解记账主链路

- **WHEN** 新开发者阅读 SCHEMA.md 的「业务链路」或等价章节
- **THEN** 可理解从 users → categories → transactions → reports 的数据流
- **AND** 知晓报表查询需过滤 `deleted_at IS NULL`

### Requirement: 索引与性能说明

文档 SHALL 列出 `schema.sql` 中定义的全部业务索引及其用途。

#### Scenario: 索引可查

- **WHEN** 开发者查阅索引章节
- **THEN** 可看到 `idx_transactions_user_date`、`idx_budgets_user_month` 等索引及对应查询场景

### Requirement: README 入口

`README.md` SHALL 包含指向 `database/SCHEMA.md` 的链接及一句话说明（数据库表结构文档）。

#### Scenario: 从 README 导航

- **WHEN** 开发者阅读项目 README
- **THEN** 可找到「数据库 / 表结构」类小节并跳转到 SCHEMA.md

### Requirement: 无 schema 行为变更

本能力 MUST NOT 修改表结构、枚举值或外键约束（文档与注释除外）。

#### Scenario: 仅文档变更

- **WHEN** 本变更实施完成
- **THEN** `database/schema.sql` 的 CREATE TABLE 列定义与迁移前一致（仅允许增加 SQL 注释）
- **AND** 应用 API 行为无变化
