## MODIFIED Requirements

### Requirement: 统一 actionResults 响应契约

`POST /api/ai/chat` 与 `POST /api/ai/chat/quick` 的 JSON 响应 SHALL 包含可选数组 `actionResults`。每项 SHALL 含 `action`（枚举）、`success`（boolean），并 MAY 含 `data`、`preview`、`missing`、`error`。SSE 流式响应的 `done` 事件 SHALL 携带相同 `actionResults`。

Kernel Gate 返回 preview 时，actionResults SHALL 含 `success: false`、`preview` 对象及 `error: 'awaiting_confirmation'`（与删账 preview 一致）。slot_fill 时 SHALL 含 `missing` 数组。pending 过期确认 SHALL 含 `error: 'preview_expired'`。

#### Scenario: 成功记账的 actionResults

- **WHEN** 用户对话触发成功落库
- **THEN** 响应 SHALL 含 `actionResults` 项 `{ action: 'transaction_created', success: true, data: { id, amount, categoryName, ... } }`
- **AND** `data.categoryName` SHALL 为二级叶子名

#### Scenario: 记账 preview 待确认

- **WHEN** 记账 Gate 返回 preview（如 default_leaf 兜底）
- **THEN** 响应 SHALL 含 `{ action: 'transaction_created', success: false, preview: { amount, categoryName, transactionDate, type }, error: 'awaiting_confirmation' }`
- **AND** reply SHALL 请用户确认或取消

#### Scenario: 槽位缺失的 actionResults

- **WHEN** 用户请求记账但缺少金额
- **THEN** 响应 MAY 含 `{ action: 'transaction_created', success: false, missing: ['amount'] }`
- **AND** `reply` SHALL 引导用户补充

#### Scenario: preview 过期

- **WHEN** 用户对已过期 pending 发送「确认」
- **THEN** 响应 SHALL 含 `error: 'preview_expired'`
- **AND** MUST NOT 含 success true 的 transaction_created

#### Scenario: 预览待确认删账

- **WHEN** 用户请求删除账单且 Agent 已定位目标
- **THEN** 响应 MAY 含 `{ action: 'transaction_deleted', success: false, preview: { id, amount, categoryName }, error: 'awaiting_confirmation' }`
