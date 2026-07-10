## ADDED Requirements

### Requirement: AI 对话批量设置月度预算

Chat Agent SHALL 暴露 `set_monthly_budgets` Tool，支持在一次调用中设置总预算与多个类目预算。当用户在同一条消息中描述总预算及多个类目金额时，Agent MUST 优先调用该 Tool 而非多次调用 `set_category_budget`。

Tool MUST 复用 `budgetService` 逻辑：更新 `users.monthly_budget`、upsert 当月 `budgets`（`category_id=null`）及各类目 `budgets` 行。

#### Scenario: 一次性设置总预算与多类目

- **WHEN** 用户发送「总共1500，停车费300，水电300」
- **THEN** chatAgent SHALL 调用 `set_monthly_budgets` 一次
- **AND** `users.monthly_budget` SHALL 为 1500
- **AND** `budgets` 表 SHALL 含当月各类目预算行

#### Scenario: 类目名无法匹配

- **WHEN** 用户提供的类目名在系统中不存在
- **THEN** Tool SHALL 返回失败明细
- **AND** Agent SHALL 引导用户确认类目名称

## MODIFIED Requirements

### Requirement: SQL Tool 暴露数据库查询能力

Chat Agent SHALL 通过 LangChain `DynamicStructuredTool` 暴露查询 Tools 与写 Tools，其中包括 **`set_monthly_budgets`**（批量预算）。`set_total_budget` 更新总预算时 MUST 同步 upsert 当月 `budgets`（`category_id=null`）行，与 `applyBudgetSuggestions` 行为一致。

#### Scenario: Agent 查询本月餐饮总额

- **WHEN** 用户问「本月餐饮花了多少」
- **THEN** chatAgent SHALL 调用 SQL 查询 Tool 并返回准确金额

#### Scenario: 设置总预算双写

- **WHEN** 用户通过 `set_total_budget` 或 `set_monthly_budgets` 设置总预算
- **THEN** 系统 SHALL 更新 `users.monthly_budget`
- **AND** SHALL upsert 当月 `budgets` 总预算行（`category_id` 为空）
