## ADDED Requirements

### Requirement: AI 创建家庭邀请码复制反馈

当 `actionResults` 含 `{ action: 'family_created', success: true, data: { inviteCode, ... } }` 时，前端 SHALL 展示可复制邀请码的 UI（`van-dialog` 或等价组件），而不仅依赖 Toast 一闪而过。该行为 SHALL 同时适用于 `AiAssistantView`（含 SSE `done`）与 `AiQuickAsk`。

#### Scenario: 助手页创建家庭后弹窗

- **WHEN** 用户在 AI 助手 Tab 对话成功创建家庭
- **THEN** 系统 SHALL 弹出邀请码对话框
- **AND** 用户 SHALL 可一键复制邀请码

#### Scenario: 快捷问答创建家庭后弹窗

- **WHEN** 用户通过 AiQuickAsk 成功创建家庭
- **THEN** 系统 SHALL 同样展示邀请码复制对话框

## MODIFIED Requirements

### Requirement: 对话写操作前端反馈

`AiAssistantView.vue` SHALL 解析响应中的 `actionResults` 并向用户展示操作结果：成功时 Toast；`family_created` 成功时 SHALL 额外唤起邀请码复制对话框；存在 `preview` 且待确认时 SHALL 支持用户回复「确认」继续执行。

`AiQuickAsk.vue` SHALL 对记账、设预算、备份等成功写操作展示 Toast 并触发 dashboard 缓存失效；`family_created` 成功时 SHALL 唤起邀请码复制对话框。

#### Scenario: 助手页落账 Toast

- **WHEN** AiAssistantView 收到 `actionResults` 含成功的 `transaction_created`
- **THEN** 用户 SHALL 看到落账成功反馈

#### Scenario: 快捷问答简单写操作

- **WHEN** AiQuickAsk 触发成功备份
- **THEN** SHALL 显示「备份已创建」Toast

#### Scenario: 创建家庭邀请码可复制

- **WHEN** AI 对话返回成功的 `family_created` 且 `data.inviteCode` 存在
- **THEN** 用户 SHALL 看到邀请码复制对话框
- **AND** MUST NOT 仅依赖 Toast 展示邀请码
