# backend-code-documentation

## Purpose

定义后端 TypeScript 源码的中文注释规范与可读性要求，帮助开发者理解架构、安全流程与跨模块协作，且不改变运行时 API 行为。

## Requirements

### Requirement: 后端核心模块可读注释

系统 SHALL 在 `backend/src/` 核心 TypeScript 源文件中提供简体中文注释，说明模块职责、请求处理流程及非显然的业务/安全逻辑，且不改变运行时行为。

#### Scenario: 入口与中间件可理解

- **WHEN** 开发者阅读 `backend/src/index.ts` 与 `middleware/` 下文件
- **THEN** 可识别 Express 启动顺序、中间件挂载顺序及 errorHandler 位置
- **AND** 注释说明各中间件的用途（日志、CORS、JSON、JWT 鉴权等）

#### Scenario: 认证与安全流程可理解

- **WHEN** 开发者阅读 `routes/auth.ts` 与 `services/passwordCryptoService.ts`
- **THEN** 可理解 RSA 传输加密、bcrypt 存储、JWT 签发的关系
- **AND** 登录/注册路由注释说明请求体字段与主要响应结构

#### Scenario: 注释不污染 API 行为

- **WHEN** 仅增加或更新注释
- **THEN** HTTP 接口路径、状态码与响应 JSON 结构保持不变

### Requirement: AI LangChain 模块注释

`backend/src/ai/**` 下所有 TypeScript 文件 MUST 遵循 `backend/COMMENTS.md`：文件顶部说明 LangChain 组件类型（Tool/Chain/Agent/Memory/RAG）、在 Agent 链路中的位置、依赖模块及学习要点；Tool 须注释参数含义与 SQL 目的。

#### Scenario: Tool 文件可读

- **WHEN** 开发者打开 `backend/src/ai/langchain/tools/queryTransactions.ts`
- **THEN** 可在文件顶部理解该 Tool 如何被 Chat Agent 调用

#### Scenario: RAG 模块可读

- **WHEN** 开发者打开 `backend/src/ai/langchain/rag/vectorStore.ts`
- **THEN** 注释说明 Chroma Collection 命名、metadata 过滤与索引更新策略

### Requirement: 后续 backend 代码遵循注释规范

系统 SHALL 提供可执行的注释规范（Cursor rule 或 `backend/COMMENTS.md`），后续对 `backend/**/*.ts` 的新增与修改 MUST 对新增模块、路由与非显然逻辑补充中文注释；**AI/LangChain 模块 MUST 额外说明 Agent 链路位置**。

#### Scenario: 规范可被 AI 与开发者引用

- **WHEN** 在项目中新增 backend 路由或服务文件
- **THEN** 文件顶部包含模块职责说明
- **AND** 对外暴露的路由处理函数包含流程或业务意图注释

#### Scenario: 避免低价值注释

- **WHEN** 代码语义已自解释（如 `const PORT = process.env.PORT || 3000`）
- **THEN** 不必为每行添加注释
- **AND** 注释重点放在架构、安全与跨模块协作
