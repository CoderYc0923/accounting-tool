## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: AI 表 Prisma 与 migration 同步

修改 AI 相关表结构时 MUST 同步 `database/schema.sql`、`backend/prisma/schema.prisma`、`database/SCHEMA.md`，并对已有非空库提供 `database/migrations/*.sql`。

#### Scenario: 新增 ai_chat_sessions 表

- **WHEN** 变更合并前审查 database 相关文件
- **THEN** 三处 schema 定义一致且 migration 脚本可独立执行
