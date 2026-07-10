## MODIFIED Requirements

### Requirement: AI 对话会话与 Memory

系统 SHALL 提供 `POST /api/ai/chat`（支持 sessionId 与 SSE 流式）、`POST /api/ai/chat/quick`（单次问答）、会话 CRUD API。对话历史 SHALL 持久化至 `ai_chat_sessions` 与 `ai_chat_messages`。Kernel/Pipeline 主路径 SHALL 经 Memory 模块加载 `ResolvedContext`（含 `lastTopic`、最近 `AI_CHAT_MEMORY_WINDOW` 条消息、`rollingSummary`）；LangChain chatAgent 降级路径 SHALL 注入 `recentMessages` 与 `rollingSummary`。写操作成功时，响应 SHALL 包含 `actionResults` 数组（见 `ai-conversational-actions`）。为向后兼容，记账成功 MAY 同时包含顶层 `transactionCreated` 字段。

`GET /api/ai/chat/sessions` 与 `GET /api/ai/chat/sessions/:id/messages` SHALL 支持分页参数 `page`（默认 1）与 `pageSize`（默认 30，最大 100），响应 SHALL 包含 `total`、`page`、`pageSize` 及 `data` 字段。

#### Scenario: 独立页多轮对话

- **WHEN** 用户在 AI 助手 Tab 发送「本月花了多少」后继续问「那餐饮呢」
- **THEN** 系统 SHALL 基于同 session 的 `lastTopic` 与 Memory 窗口内历史回答

#### Scenario: 历史会话切回跟进

- **WHEN** 用户离开 AI 助手页后返回并打开同一会话
- **AND** 发送「其中午餐罗列明细」
- **THEN** 系统 SHALL 继承该会话查账主题并返回午餐明细
- **AND** MUST NOT 追问记账金额

#### Scenario: 嵌入式快捷问答

- **WHEN** 用户在报告页通过 AiQuickAsk 提问
- **THEN** 系统 SHALL 通过 `/api/ai/chat/quick` 返回单次回复
- **AND** MUST NOT 继承 AI 助手 Tab 会话的 `lastTopic`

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
