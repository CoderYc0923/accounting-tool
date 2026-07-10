## MODIFIED Requirements

### Requirement: SQL Tool 暴露数据库查询能力

Chat Agent SHALL 通过 LangChain `DynamicStructuredTool` 暴露至少：`queryTransactions`、`getBudgetStatus`、`getCategoryBreakdown`、`getMonthlySpendingSummary`、`listCategories`，以及写 Tools（`createTransaction`、预算/备份、类目/家庭、删改类）。查询与写 Tools MUST 使用参数化查询并限定当前 `userId` 闭包。`queryTransactions` SHALL 仅用于账单明细列表；月度总额统计 MUST 使用 `getMonthlySpendingSummary`、`getBudgetStatus` 或 `getCategoryBreakdown` 的预聚合字段。

#### Scenario: Agent 查询本月餐饮总额

- **WHEN** 用户问「本月餐饮花了多少」
- **THEN** chatAgent SHALL 调用 SQL Tool 并返回基于数据库的准确金额

#### Scenario: Agent 陈述消费时落账

- **WHEN** 用户陈述「奶茶18元」
- **THEN** chatAgent SHALL 调用 `create_transaction` 而非仅文本回复

#### Scenario: Agent 查询本月总支出

- **WHEN** 用户问「本月一共花了多少」或「我这个月花了多少」
- **THEN** chatAgent SHALL 优先调用 `get_monthly_spending_summary`（type=expense，默认当月）
- **THEN** 回复金额 SHALL 等于 Tool 返回的 `total` 字段

## ADDED Requirements

### Requirement: get_monthly_spending_summary Tool

系统 SHALL 提供 `get_monthly_spending_summary` LangChain Tool，按 `monthDateRange` 语义汇总指定月份用户的 expense 或 income 总额与笔数。参数：`month`（YYYY-MM，可选，默认当月）、`type`（expense | income | both，默认 expense）。返回 JSON MUST 含 `month`、`type`、`total`（number）、`transactionCount`（number）。

#### Scenario: 默认当月支出汇总

- **WHEN** Agent 调用 `get_monthly_spending_summary` 不传 month
- **THEN** Tool SHALL 返回当前自然月的 expense 总额与笔数
- **AND** SQL SHALL 使用 `transaction_date >= start AND transaction_date < end` 与 reports 一致

#### Scenario: 指定月份收入汇总

- **WHEN** Agent 调用 `get_monthly_spending_summary` 且 month=`2026-06`、type=`income`
- **THEN** Tool SHALL 返回 2026-06 月 income 的 total 与 transactionCount

### Requirement: Chat Prompt 聚合工具路由

Chat Agent 系统 Prompt SHALL 规定：用户问当月/指定月总支出或总收入时 MUST 调用 `get_monthly_spending_summary`（首选）或读取 `get_budget_status.totalSpent`；问类目排名用 `get_category_breakdown`；问账单明细用 `query_transactions`；禁止未调用 SQL Tool 即回答具体金额。

#### Scenario: 本月花费路由

- **WHEN** 用户消息含「这个月花了多少」「本月支出」等总花费意图
- **THEN** Agent Prompt 规则 SHALL 指向 `get_monthly_spending_summary` 而非 `query_transactions`
