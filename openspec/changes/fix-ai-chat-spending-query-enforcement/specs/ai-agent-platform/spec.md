## ADDED Requirements

### Requirement: 查账意图识别与 Tool 调用兜底

chatAgent SHALL 在调用 LangChain AgentExecutor 之前或之后，对用户消息执行确定性查账意图识别（规则/正则，不依赖 LLM）。当识别为「时间段总支出/总收入」类问题时，系统 MUST 确保最终回复基于 SQL 聚合结果：若 Agent intermediateSteps 未包含 `get_monthly_spending_summary`、`get_budget_status.totalSpent` 或 `get_category_breakdown.grandTotal` 等等价聚合输出，服务端 SHALL 直接调用共享 SQL 聚合函数并覆盖/修正回复。

#### Scenario: 识别本月总支出意图

- **WHEN** 用户消息含「这个月/本月」与「花了/支出/消费」且未指定具体类目
- **THEN** `detectSpendingQueryIntent` SHALL 返回 `relativePeriod: this_month` 与 `type: expense`

#### Scenario: Agent 跳过 Tool 时强制聚合

- **WHEN** 查账意图已识别且 Agent 执行完毕但 intermediateSteps 无聚合 Tool 调用
- **THEN** chatAgent SHALL 调用 `fetchMonthlySpendingSummary`（或等价函数）
- **AND** 最终 reply SHALL 引用该结果的 total 与 period

#### Scenario: Agent 已正确调 Tool 时不重复

- **WHEN** Agent intermediateSteps 已含 `get_monthly_spending_summary` 且 observation 含 total
- **THEN** 服务端 SHALL NOT 再次执行强制聚合
- **AND** SHALL 保留 LLM 组织的自然语言回复
