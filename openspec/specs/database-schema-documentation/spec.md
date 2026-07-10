# database-schema-documentation

## Purpose

定义 MySQL 库表结构文档（`database/SCHEMA.md`）的覆盖范围、与 DDL/Prisma 一致性要求及 README 导航入口，帮助开发者理解数据模型而不改变运行时行为。

## Requirements

### Requirement: 库表结构主文档

项目 SHALL 提供 `database/SCHEMA.md`，用中文说明 MySQL 库 `accounting_tool` 中全部业务表，包括既有 8 张表（`users`、`categories`、`transactions`、`budgets`、`families`、`family_members`、`ai_learning_rules`、`backups`）及 AI 扩展 4 张表（`user_llm_credentials`、`ai_chat_sessions`、`ai_chat_messages`、`ai_report_summaries`）。

#### Scenario: 开发者查阅表职责

- **WHEN** 开发者打开 `database/SCHEMA.md`
- **THEN** 可在文档中找到每张表的职责说明与主要字段释义
- **AND** 文档包含 Mermaid 或等价的 ER 关系图

#### Scenario: 与 DDL 一致

- **WHEN** 对比 `database/schema.sql` 与 `database/SCHEMA.md`
- **THEN** 表名、字段名、枚举值与 DDL 一致
- **AND** 若存在差异，以 `schema.sql` 为准并在文档中标注同步责任

#### Scenario: AI 表文档完整

- **WHEN** 开发者查阅 AI 相关表
- **THEN** 文档 SHALL 说明 BYOK 密钥加密存储字段与 chat 会话/message 关系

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

### Requirement: AI 表 Prisma 与 migration 同步

修改 AI 相关表结构时 MUST 同步 `database/schema.sql`、`backend/prisma/schema.prisma`、`database/SCHEMA.md`，并对已有非空库提供 `database/migrations/*.sql`。

#### Scenario: 新增 ai_chat_sessions 表

- **WHEN** 变更合并前审查 database 相关文件
- **THEN** 三处 schema 定义一致且 migration 脚本可独立执行

### Requirement: 预算表与用户总预算语义

`database/SCHEMA.md` SHALL 明确：

- `users.monthly_budget`：用户**默认月度总预算**，设置后持续用于各月 `GET /api/budgets` 的 `totalBudget`，直至用户再次修改。
- `budgets` 表：按 `month`（`YYYY-MM`）存储**该月**预算明细；`category_id=NULL` 为当月总预算快照；`category_id` 非空为**该月该类目**预算上限。
- 类目预算行**不会**自动复制到下月；新月份若无对应 `budgets` 行，预算页仅显示总预算与已有类目行。

#### Scenario: 理解总预算持久性

- **WHEN** 开发者阅读 SCHEMA 预算章节
- **THEN** SHALL 能区分 users 总预算（跨月默认）与 budgets 类目行（按月）

#### Scenario: 理解下月类目预算

- **WHEN** 用户仅在上月设置了类目预算且未在本月重新设置
- **THEN** 文档 SHALL 说明本月 `categoryBudgets` 可能为空或不含该类目
