## ADDED Requirements

### Requirement: AI 对话请求超时配置

`POST /api/ai/chat` 与 `POST /api/ai/chat/quick` 的前端 HTTP 客户端 SHALL 使用不低于 **45 秒** 的请求超时（区别于全局 15 秒默认）。AI 助手页在请求进行中 SHALL 展示 loading 状态。

#### Scenario: 复合预算指令不 canceled

- **WHEN** 用户在 AI 助手页发送含总预算与多类目的设置指令
- **THEN** 前端 SHALL 等待至少 45 秒再判定超时
- **AND** 成功时 SHALL 展示 assistant 回复与 budget 相关 `actionResults` Toast

#### Scenario: 超时友好提示

- **WHEN** AI 对话请求超过客户端超时
- **THEN** 前端 SHALL Toast 提示超时
- **AND** SHALL 建议用户到预算页确认是否已写入

### Requirement: 预算设置成功说明

当 AI 通过对话成功设置预算时，assistant 回复 SHALL 区分说明：**总预算**（`users.monthly_budget`，持续有效直至修改）与 **类目预算**（`budgets` 表当月行，仅对应当前 `YYYY-MM` 月份）。

#### Scenario: 回复含预算语义

- **WHEN** 用户通过对话成功设置总预算 1500 及类目预算
- **THEN** 回复 SHALL 包含总预算金额及「默认持续有效」或等价表述
- **AND** SHALL 说明类目预算仅适用于当前月份
