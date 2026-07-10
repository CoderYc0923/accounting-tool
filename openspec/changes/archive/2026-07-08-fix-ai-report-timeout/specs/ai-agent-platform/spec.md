## MODIFIED Requirements

### Requirement: LLM 消费报告文案

`GET /api/reports/ai-report` SHALL 在 SQL 统计数据基础上调用 reportAgent 生成 LLM 解读文案，并将摘要写入 `ai_report_summaries` 及 RAG 索引。SQL 聚合与 LLM narrative 生成 MUST NOT 形成循环调用（`generateConsumptionReport` 与 `runReportAgent` 不得相互重入）。

#### Scenario: 报告含 LLM 解读

- **WHEN** 用户请求月度 AI 报告且 LLM 可用
- **THEN** 响应 SHALL 包含 `narrative` 字段（LLM 生成的中文解读）

#### Scenario: LLM 不可用时快速 fallback

- **WHEN** 用户请求 AI 报告且 LLM 不可用或调用超时
- **THEN** 系统 SHALL 在 30 秒内返回响应
- **AND** `narrative` SHALL 为模板生成的中文摘要（非空）
- **AND** 响应 SHALL 仍包含完整 SQL 统计字段（totalExpense、topCategories 等）

#### Scenario: 无循环调用

- **WHEN** 后端处理 `GET /api/reports/ai-report`
- **THEN** `buildConsumptionReportData`（或等价 SQL 聚合）SHALL 仅执行一次 per 请求
- **AND** MUST NOT 因 `orchestrateReportNarrative` → `runReportAgent` → `generateConsumptionReport` 形成无限递归
