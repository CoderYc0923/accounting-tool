## ADDED Requirements

### Requirement: LangChain Agent 分层架构

系统 SHALL 在 `backend/src/ai/` 下实现 LangChain 分层：modelFactory、SQL Tools、RAG Retriever Tools、parse/chat/report/budget 四个 Agent/Chain，以及 orchestrator 统一入口。`aiService.ts` SHALL 保留为薄门面并委托 orchestrator，以兼容现有路由调用。

#### Scenario: 文本解析走 parseAgent

- **WHEN** 客户端调用 `POST /api/transactions/parse`
- **THEN** 请求经 orchestrator 路由至 parseAgent Chain
- **THEN** 返回结构化 `{ amount, categoryName, type, note, transactionDate }`

#### Scenario: 学习规则优先于 LLM

- **WHEN** 用户输入文本命中 `ai_learning_rules`
- **THEN** parseAgent 链路 SHALL 在调用 LLM 前返回规则匹配结果

### Requirement: SQL Tool 暴露数据库查询能力

Chat Agent SHALL 通过 LangChain `DynamicStructuredTool` 暴露至少：`queryTransactions`、`getBudgetStatus`、`getCategoryBreakdown`、`listCategories`。所有 Tool MUST 使用参数化查询并限定当前 `userId`。

#### Scenario: Agent 查询本月餐饮总额

- **WHEN** 用户问「本月餐饮花了多少」
- **THEN** chatAgent SHALL 调用 SQL Tool 并返回基于数据库的准确金额

### Requirement: 模型降级链

当所选模型不可用或无 Key 时，系统 SHALL 按配置降级：DeepSeek 无 Key → 提示教程；智谱不可用 → parse 降级关键词规则；对话可降级为 SQL-only 模板回复。

#### Scenario: 智谱 Key 未配置时解析仍可用

- **WHEN** `ZHIPU_API_KEY` 未设置且用户输入「麻辣烫18元」
- **THEN** parseAgent SHALL 通过关键词规则返回解析结果

### Requirement: LLM 消费报告文案

`GET /api/reports/ai-report` SHALL 在 SQL 统计数据基础上调用 reportAgent 生成 LLM 解读文案，并将摘要写入 `ai_report_summaries` 及 RAG 索引。

#### Scenario: 报告含 LLM 解读

- **WHEN** 用户请求月度 AI 报告且 LLM 可用
- **THEN** 响应 SHALL 包含 `narrative` 字段（LLM 生成的中文解读）
