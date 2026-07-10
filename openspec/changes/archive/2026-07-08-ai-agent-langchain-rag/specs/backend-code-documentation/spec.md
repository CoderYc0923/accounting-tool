## ADDED Requirements

### Requirement: AI LangChain 模块注释

`backend/src/ai/**` 下所有 TypeScript 文件 MUST 遵循 `backend/COMMENTS.md`：文件顶部说明 LangChain 组件类型（Tool/Chain/Agent/Memory/RAG）、在 Agent 链路中的位置、依赖模块及学习要点；Tool 须注释参数含义与 SQL 目的。

#### Scenario: Tool 文件可读

- **WHEN** 开发者打开 `backend/src/ai/langchain/tools/queryTransactions.ts`
- **THEN** 可在文件顶部理解该 Tool 如何被 Chat Agent 调用

#### Scenario: RAG 模块可读

- **WHEN** 开发者打开 `backend/src/ai/langchain/rag/vectorStore.ts`
- **THEN** 注释说明 Chroma Collection 命名、metadata 过滤与索引更新策略

## MODIFIED Requirements

### Requirement: 后续 backend 代码遵循注释规范

系统 SHALL 提供可执行的注释规范（Cursor rule 或 `backend/COMMENTS.md`），后续对 `backend/**/*.ts` 的新增与修改 MUST 对新增模块、路由与非显然逻辑补充中文注释；**AI/LangChain 模块 MUST 额外说明 Agent 链路位置**。

#### Scenario: 规范可被 AI 与开发者引用

- **WHEN** 在项目中新增 backend 路由或服务文件
- **THEN** 文件顶部包含模块职责说明
- **AND** 对外暴露的路由处理函数包含流程或业务意图注释

#### Scenario: 避免低价值注释

- **WHEN** 审查新增注释
- **THEN** 注释解释意图而非复述代码字面含义
