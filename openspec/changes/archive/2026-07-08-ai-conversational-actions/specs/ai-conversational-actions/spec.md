## ADDED Requirements

### Requirement: 对话写操作执行模式

系统 SHALL 为 Chat Agent 写 Tools 定义三种执行模式，并在 Prompt 中约束 Agent 行为：

1. **自动执行**：必填字段齐全时 Tool 直接写库（如记账、备份、明确金额的设预算）
2. **槽位填充**：必填字段缺失时 Tool MUST NOT 写库，SHALL 返回 `missing` 字段列表；Agent SHALL 在同 session 多轮追问直至齐全
3. **预览确认**：删改/移除类操作 MUST 先展示预览或定位结果；仅当用户明确确认（口头「确认」或 Tool 参数 `confirmed: true`）后 SHALL 执行

Agent MUST NOT 在写 Tool 未返回 `success: true` 时向用户声称操作已完成。

#### Scenario: 槽位填充建类目

- **WHEN** 用户说「帮我增加一个类目」且未提供名称
- **THEN** Agent SHALL 追问类目名称与类型
- **AND** MUST NOT 调用写库直至 `name` 等必填字段齐全

#### Scenario: 确认后删除账单

- **WHEN** 用户要求删除某笔账单
- **THEN** Agent SHALL 先定位并展示预览（金额、类目、日期）
- **AND** 仅在用户确认后 SHALL 调用删除 Tool 且 `confirmed` 为 true

#### Scenario: 禁止幻觉完成

- **WHEN** 写 Tool 返回 `success: false`
- **THEN** Agent 回复 SHALL NOT 包含「已记录」「已创建」「已删除」等完成态表述

### Requirement: 对话写操作安全边界

AI 对话链路 MUST NOT 提供执行以下操作的 Tool：用户注册、登录、修改密码、开启/验证隐私锁。上述操作 SHALL 仅通过现有认证页面与 API 完成。

#### Scenario: 拒绝代登录

- **WHEN** 用户在对话中说「帮我登录」
- **THEN** Agent SHALL 引导用户前往登录页
- **AND** MUST NOT 调用任何认证写 API

### Requirement: 统一 actionResults 响应契约

`POST /api/ai/chat` 与 `POST /api/ai/chat/quick` 的 JSON 响应 SHALL 包含可选数组 `actionResults`。每项 SHALL 含 `action`（枚举）、`success`（boolean），并 MAY 含 `data`、`preview`、`missing`、`error`。SSE 流式响应的 `done` 事件 SHALL 携带相同 `actionResults`。

#### Scenario: 成功记账的 actionResults

- **WHEN** 用户对话触发成功落账
- **THEN** 响应 SHALL 含 `actionResults` 项 `{ action: 'transaction_created', success: true, data: { id, amount, categoryName, ... } }`

#### Scenario: 槽位缺失的 actionResults

- **WHEN** 用户请求建类目但缺少名称
- **THEN** 响应 MAY 含 `{ action: 'category_create', success: false, missing: ['name'] }`
- **AND** `reply` SHALL 引导用户补充

#### Scenario: 预览待确认

- **WHEN** 用户请求删除账单且 Agent 已定位目标
- **THEN** 响应 MAY 含 `{ action: 'transaction_delete', success: false, preview: { id, amount, categoryName }, error: 'awaiting_confirmation' }`
