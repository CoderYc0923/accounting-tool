## MODIFIED Requirements

### Requirement: 写操作后数据刷新

前端在收到成功的写操作 `actionResults` 后 SHALL 失效 dashboard 内存缓存，并 **通知当前已挂载的首页** 重新拉取 `GET /api/reports/dashboard`。用户留在首页使用 `AiQuickAsk` 完成写操作后 SHALL **无需离开再返回** 即可看到更新后的今日支出、本月概览与类目消费等统计。

影响 dashboard 的写操作至少包括：`transaction_created`、`transaction_updated`、`transaction_deleted`、`budget_set`、`budget_applied`。

#### Scenario: 首页同页快捷问答记账后即时更新

- **WHEN** 用户在 `HomeView` 通过 `AiQuickAsk` 成功创建账单
- **THEN** 首页 dashboard 数字 SHALL 在当页自动刷新
- **AND** 今日支出/本月概览 SHALL 反映新账单

#### Scenario: 记账后从其他页返回首页

- **WHEN** 用户在 AI 助手 Tab 成功创建账单后返回首页
- **THEN** 首页统计数据 SHALL 反映新账单（不因 60s 缓存显示旧值）

#### Scenario: 仅查询不写库不刷新

- **WHEN** 用户通过 AiQuickAsk 仅查询「本月花了多少」且未触发写操作
- **THEN** 首页 SHALL NOT 因查询而额外刷新 dashboard（除非缓存已过期）
