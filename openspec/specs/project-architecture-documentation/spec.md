# project-architecture-documentation

## Purpose

定义仓库根目录开发者架构总览文档（`ARCHITECTURE.md`）的内容范围与维护要求，便于新成员理解全栈业务与技术设计。

## Requirements

### Requirement: 根目录开发者架构文档

项目 SHALL 在仓库根目录提供 `ARCHITECTURE.md`，面向开发者说明：核心业务流程、前后端技术分层、Express API 域划分、MySQL 表关系与职责、LangChain Agent/RAG 数据流、本地开发与生产部署拓扑。文档 MUST 使用中文、含 mermaid 图，并链接至 `database/SCHEMA.md` 与 `README.md`。

#### Scenario: 新开发者 onboarding

- **WHEN** 开发者克隆仓库并打开 `ARCHITECTURE.md`
- **THEN** SHALL 能在文档中理解从「用户记账」到「MySQL 落库」再到「AI 查账」的完整链路

#### Scenario: 数据库细节下钻

- **WHEN** 开发者需字段级说明
- **THEN** `ARCHITECTURE.md` SHALL 链接至 `database/SCHEMA.md`
