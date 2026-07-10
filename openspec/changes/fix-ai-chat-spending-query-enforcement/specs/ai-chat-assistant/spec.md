## MODIFIED Requirements

### Requirement: 月度花费问答准确性

当用户询问当月或指定时间段的总支出/总收入（如「本月花了多少」「上周花了多少」「这个月我花了多少了」）时，系统 MUST 通过 SQL 聚合得到真实总额后再回复。chatAgent SHALL 优先让 LLM 调用 `get_monthly_spending_summary`；若 LLM 未调用聚合 Tool 但消息命中服务端查账意图规则，系统 MUST 自动执行等价 SQL 聚合并基于结果组织回复，MUST NOT 在未执行 SQL 聚合的情况下向用户返回具体金额（含 0 元）。

#### Scenario: 本月总支出（有记录）

- **WHEN** 用户在本月有 expense 记录且问「我这个月花了多少」或「这个月我花了多少了」
- **THEN** 系统 SHALL 通过 `get_monthly_spending_summary`（LLM 调用或服务端强制兜底）得到 total
- **AND** 回复中的支出总额 SHALL 与数据库 SUM 一致且大于 0

#### Scenario: LLM 未调 Tool 时服务端兜底

- **WHEN** 用户问法命中查账意图规则且 LLM Agent 未在 intermediateSteps 中调用聚合 SQL Tool
- **THEN** 服务端 SHALL 自动执行 SQL 聚合
- **AND** 回复 SHALL 使用聚合结果中的 total，不得编造 0 元

#### Scenario: 无支出记录

- **WHEN** 用户本月无任何 expense 记录且问「本月花了多少」
- **THEN** 回复 SHALL 说明该时段支出为 0 元
- **AND** 该结论 SHALL 来自 SQL 聚合返回的 `total: 0` 与 `transactionCount: 0`
