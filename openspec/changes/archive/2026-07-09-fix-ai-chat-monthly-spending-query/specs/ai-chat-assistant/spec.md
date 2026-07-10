## ADDED Requirements

### Requirement: 对话响应 ragAvailable 字段语义

`POST /api/ai/chat` 与 SSE 流式响应 SHALL 包含布尔字段 `ragAvailable`，表示当前请求是否挂载了 RAG Retriever Tools。`ragAvailable: true` 当且仅当 `CHROMA_URL` 已配置且 Chroma heartbeat 成功；否则为 `false`。月度花费等精确聚合统计 SHALL 不依赖 RAG，在 `ragAvailable: false` 时仍 MUST 通过 SQL Tools 返回准确数据。

#### Scenario: 本地开发无 Chroma

- **WHEN** 后端未配置 `CHROMA_URL`
- **THEN** `/api/ai/chat` 响应 SHALL 含 `ragAvailable: false`
- **AND** 用户问「本月花了多少」时 SHALL 仍可通过 SQL Tool 得到正确总额

#### Scenario: 生产环境 Chroma 可用

- **WHEN** `CHROMA_URL` 可达且 heartbeat 成功
- **THEN** 响应 SHALL 含 `ragAvailable: true`
- **AND** chatAgent SHALL 额外挂载 RAG Tools 供语义回忆类问题使用

### Requirement: 月度花费问答准确性

当用户询问当月或指定月份的总支出/总收入（如「本月花了多少」「这个月收入多少」）时，chatAgent MUST 调用 SQL 聚合 Tool（`get_monthly_spending_summary` 或 `get_budget_status` / `get_category_breakdown` 的预聚合字段）并基于返回的 `total` / `totalSpent` / `grandTotal` 回答，MUST NOT 在未调用 SQL Tool 的情况下编造金额。

#### Scenario: 本月总支出

- **WHEN** 用户在本月有 expense 记录且问「我这个月花了多少」
- **THEN** chatAgent SHALL 调用 `get_monthly_spending_summary` 或等价 SQL Tool
- **THEN** 回复中的支出总额 SHALL 与数据库 SUM 一致且大于 0（当有记录时）

#### Scenario: 无支出记录

- **WHEN** 用户本月无任何 expense 记录且问「本月花了多少」
- **THEN** 回复 SHALL 说明本月支出为 0 元
- **AND** 该结论 SHALL 来自 SQL Tool 返回的 `total: 0`
