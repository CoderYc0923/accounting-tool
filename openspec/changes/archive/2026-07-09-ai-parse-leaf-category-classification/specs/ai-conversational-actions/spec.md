## MODIFIED Requirements

### Requirement: actionResults 响应契约

写 Tool 成功时 observation JSON SHALL 含 `action` 与 `success: true`；Orchestrator 将其汇总为 HTTP 响应 `actionResults` 数组。失败、缺字段、待确认场景 SHALL 使用约定字段（`missing`、`preview`、`error`）。

#### Scenario: 记账成功

- **WHEN** `create_transaction` Tool 成功 INSERT
- **THEN** 响应 SHALL 含 `actionResults` 项 `{ action: 'transaction_created', success: true, data: { id, amount, categoryName, ... } }`
- **AND** `data.categoryName` SHALL 为二级叶子名（如「午餐」「地铁」），不得为一级分组名（如「餐饮美食」），除非该用户类目树无子叶

#### Scenario: 兜底仍为叶子

- **WHEN** 文本无法精确分类但触发默认叶子兜底
- **THEN** `data.categoryName` SHALL 为配置的默认叶子（如「日用品」）而非一级分组

#### Scenario: 建类目缺字段

- **WHEN** 用户请求建类目但缺少名称
- **THEN** 响应 MAY 含 `{ action: 'category_created', success: false, missing: ['name'] }`

#### Scenario: 删账待确认

- **WHEN** 用户请求删除账单但未确认
- **THEN** 响应 MAY 含 `{ action: 'transaction_deleted', success: false, preview: { id, amount, categoryName }, error: 'awaiting_confirmation' }`
