## ADDED Requirements

### Requirement: 对话写操作前端反馈

`AiAssistantView.vue` SHALL 解析响应中的 `actionResults` 并向用户展示操作结果：成功时 Toast 或消息内标签（含关键字段如金额、类目名）；槽位缺失时依赖 Agent 文本追问；存在 `preview` 且待确认时 SHALL 展示预览并支持用户回复「确认」或 Phase 4 可选 `van-dialog` 确认。

`AiQuickAsk.vue` SHALL 对 Phase 1–2 成功写操作（记账、设预算、备份）展示 Toast 并触发 dashboard/账单缓存失效；对需多轮槽位填充或破坏性确认的场景 SHALL 提示用户前往 AI 助手页继续。

#### Scenario: 助手页落账 Toast

- **WHEN** AiAssistantView 收到 `actionResults` 含成功的 `transaction_created`
- **THEN** 用户 SHALL 看到落账成功反馈

#### Scenario: 快捷问答简单写操作

- **WHEN** AiQuickAsk 触发成功备份
- **THEN** SHALL 显示「备份已创建」Toast

#### Scenario: 快捷问答引导完整助手

- **WHEN** AiQuickAsk 收到 `missing` 字段的 category 创建
- **THEN** 回复区 SHALL 展示 Agent 追问
- **AND** MAY 提示「可在 AI 助手页继续完善」

### Requirement: 写操作后数据刷新

前端在收到成功的写操作 `actionResults` 后 SHALL 失效或刷新相关缓存（dashboard、账单列表、预算、类目），使用户返回对应 Tab 时看到最新数据。

#### Scenario: 记账后首页更新

- **WHEN** 对话成功创建账单
- **THEN** 用户返回首页时统计数据 SHALL 反映新账单

## MODIFIED Requirements

### Requirement: AI 对话会话与 Memory

系统 SHALL 提供 `POST /api/ai/chat`（支持 sessionId 与 SSE 流式）、`POST /api/ai/chat/quick`（单次问答）、会话 CRUD API。对话历史 SHALL 持久化至 `ai_chat_sessions` 与 `ai_chat_messages`，并通过 LangChain Memory 注入上下文；注入 Agent 的历史 SHALL 受 Memory 滑动窗口限制（见 `ai-chat-history-retention`）。

写操作成功时，响应 SHALL 包含 `actionResults` 数组（见 `ai-conversational-actions`）。为向后兼容，记账成功 MAY 同时包含顶层 `transactionCreated` 字段（与 `actionResults` 中 `transaction_created` 等价）。

`GET /api/ai/chat/sessions` 与 `GET /api/ai/chat/sessions/:id/messages` SHALL 支持分页参数 `page`（默认 1）与 `pageSize`（默认 30，最大 100），响应 SHALL 包含 `total`、`page`、`pageSize` 及 `data` 字段。

#### Scenario: 独立页多轮对话

- **WHEN** 用户在 AI 助手 Tab 发送「本月花了多少」后继续问「那餐饮呢」
- **THEN** 系统 SHALL 基于同 session 的最近 Memory 窗口内历史上下文回答

#### Scenario: 嵌入式快捷问答

- **WHEN** 用户在报告页通过 AiQuickAsk 提问
- **THEN** 系统 SHALL 通过 `/api/ai/chat/quick` 返回单次回复

#### Scenario: 多轮建类目

- **WHEN** 用户在 AI 助手页先说「帮我加个类目」，下一条补充「叫宠物医疗」
- **THEN** 两条消息 SHALL 在同一 session Memory 内
- **AND** 第二条 SHALL 能触发成功创建（若类型等已齐）

#### Scenario: 删除会话

- **WHEN** 用户 DELETE `/api/ai/chat/sessions/:id`
- **THEN** 系统 SHALL 删除该 session 及关联 messages（仅限当前用户）

#### Scenario: 消息列表默认分页

- **WHEN** 客户端请求 `GET /api/ai/chat/sessions/:id/messages` 不带分页参数
- **THEN** 响应 SHALL 为 `{ total, page: 1, pageSize: 30, data }` 结构
- **AND** `data` 内消息 SHALL 按 `created_at` 升序

#### Scenario: 会话列表分页

- **WHEN** 客户端请求 `GET /api/ai/chat/sessions?page=2&pageSize=20`
- **THEN** 响应 SHALL 返回第 2 页会话，按 `updated_at` 降序
