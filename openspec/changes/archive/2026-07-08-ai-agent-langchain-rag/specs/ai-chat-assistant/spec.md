## ADDED Requirements

### Requirement: AI 对话会话与 Memory

系统 SHALL 提供 `POST /api/ai/chat`（支持 sessionId 与 SSE 流式）、`POST /api/ai/chat/quick`（单次问答）、会话 CRUD API。对话历史 SHALL 持久化至 `ai_chat_sessions` 与 `ai_chat_messages`，并通过 LangChain Memory 注入上下文。

#### Scenario: 独立页多轮对话

- **WHEN** 用户在 AI 助手 Tab 发送「本月花了多少」后继续问「那餐饮呢」
- **THEN** 系统 SHALL 基于同 session 的历史上下文回答

#### Scenario: 嵌入式快捷问答

- **WHEN** 用户在报告页通过 AiQuickAsk 提问
- **THEN** 系统 SHALL 通过 `/api/ai/chat/quick` 返回单次回复

#### Scenario: 删除会话

- **WHEN** 用户 DELETE `/api/ai/chat/sessions/:id`
- **THEN** 系统 SHALL 删除该 session 及关联 messages（仅限当前用户）

### Requirement: AI 助手前端入口

前端 SHALL 提供 `AiAssistantView.vue`（独立 Tab）与可复用 `AiQuickAsk.vue`（嵌入首页、报告页、预算页）。底部 Tab 栏 SHALL 包含「AI 助手」入口。

#### Scenario: 访问 AI 助手 Tab

- **WHEN** 用户点击底部「AI 助手」
- **THEN** 路由导航至 `/ai` 并展示聊天界面

#### Scenario: 流式输出

- **WHEN** 用户在 AI 助手页发送消息且客户端 Accept SSE
- **THEN** 响应 SHALL 以流式 token 逐步返回 assistant 内容
