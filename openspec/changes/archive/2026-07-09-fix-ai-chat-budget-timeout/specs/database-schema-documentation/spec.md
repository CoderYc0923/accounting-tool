## ADDED Requirements

### Requirement: 预算表与用户总预算语义

文档 SHALL 明确：

- `users.monthly_budget`：用户**默认月度总预算**，设置后持续用于各月 `GET /api/budgets` 的 `totalBudget`，直至用户再次修改。
- `budgets` 表：按 `month`（`YYYY-MM`）存储**该月**预算明细；`category_id=NULL` 行为当月总预算快照；`category_id` 非空为**该月该类目**预算上限。
- 类目预算行**不会**自动复制到下月；新月份若无对应 `budgets` 行，预算页仅显示总预算与已有类目行。

#### Scenario: 理解总预算持久性

- **WHEN** 开发者阅读 SCHEMA 预算章节
- **THEN** SHALL 能区分 users 总预算（跨月默认）与 budgets 类目行（按月）

#### Scenario: 理解下月类目预算

- **WHEN** 用户仅在上月设置了类目预算且未在本月重新设置
- **THEN** 文档 SHALL 说明本月 `categoryBudgets` 可能为空或不含该类目
