## ADDED Requirements

### Requirement: 对话落账响应元数据

`POST /api/ai/chat` 与 `POST /api/ai/chat/quick` 的 JSON 响应 SHALL 在 Chat Agent 通过 `create_transaction` Tool 成功落账时，包含可选字段 `transactionCreated`：

```json
{
  "transactionCreated": {
    "id": "uuid",
    "amount": 7,
    "categoryName": "餐饮",
    "transactionDate": "2026-07-08",
    "type": "expense"
  }
}
```

当本轮对话未落账时，该字段 MUST 省略或为 `null`。SSE 流式响应的 `done` 事件 SHALL 同样携带 `transactionCreated`（若存在）。

#### Scenario: 快捷问答落账返回元数据

- **WHEN** 用户 POST `/api/ai/chat/quick` 且消息触发成功落账
- **THEN** 响应 SHALL 包含 `reply` 与 `transactionCreated` 对象
- **AND** `transactionCreated.id` SHALL 可在 `GET /api/transactions` 列表中查到

#### Scenario: 纯查询无落账字段

- **WHEN** 用户 POST `/api/ai/chat/quick` 询问「本月花了多少」
- **THEN** 响应 SHALL NOT 包含有效的 `transactionCreated` 对象

### Requirement: 对话落账前端反馈

`AiQuickAsk.vue` 与 `AiAssistantView.vue` SHALL 在收到 `transactionCreated` 时向用户展示落账成功反馈（`showToast` 或消息内标签），文案 MUST 包含金额与类目名称。SHALL 触发 dashboard/账单相关缓存失效或刷新，使用户无需手动刷新即可在首页或账单页看到新记录。

#### Scenario: 快捷问答落账 Toast

- **WHEN** AiQuickAsk 收到含 `transactionCreated` 的响应
- **THEN** 页面 SHALL 显示 Toast 提示已自动记账（含金额与类目）

#### Scenario: AI 助手页落账反馈

- **WHEN** AiAssistantView 发送消息并成功落账
- **THEN** 用户 SHALL 看到 assistant 回复及落账成功反馈
- **AND** 首页/账单统计数据 SHALL 在返回相关页时反映新记录
