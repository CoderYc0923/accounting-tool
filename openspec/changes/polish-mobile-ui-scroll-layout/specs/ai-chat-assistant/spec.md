## MODIFIED Requirements

### Requirement: AI 助手前端入口

前端 SHALL 提供 `AiAssistantView.vue`（独立 Tab）与可复用 `AiQuickAsk.vue`（嵌入首页、报告页、预算页）。底部 Tab 栏 SHALL 包含「AI 助手」入口。AI 助手页加载会话历史时 SHALL 使用分页 API，首屏展示最新消息，并支持向上滚动加载更早消息。AI 助手页 SHALL 符合 `frontend-mobile-ui` 中 Vant 4 与移动端布局要求。会话列表删除 SHALL 使用 `van-swipe-cell` 左滑露出删除操作，并经 `van-dialog` 确认后执行。

用户发送新消息时，`AiAssistantView` SHALL 调用 `POST /api/ai/chat` 并设置 `stream: true`，通过 SSE 接收 `token` 事件并逐步更新当前 assistant 气泡内容，呈现打字机式流式输出；`done` 事件到达后 SHALL 处理 `actionResults` 与会话刷新，行为与非流式响应等价。

#### Scenario: 访问 AI 助手 Tab

- **WHEN** 用户点击底部「AI 助手」
- **THEN** 路由导航至 `/ai` 并展示聊天界面

#### Scenario: 流式输出

- **WHEN** 用户在 AI 助手页发送消息
- **THEN** 客户端 SHALL 请求 `stream: true` 并以 SSE 接收回复
- **AND** assistant 气泡内容 SHALL 随 `token` 事件逐步追加显示，而非等待整段完成后一次性出现

#### Scenario: 流式完成后 actionResults

- **WHEN** SSE 流结束并收到 `done` 事件
- **THEN** 前端 SHALL 与现有一致地处理 `actionResults`、pending preview 与会话列表刷新

#### Scenario: 向上加载更早消息

- **WHEN** 用户在某会话中向上滚动至顶部且仍有更早消息
- **THEN** 前端 SHALL 请求上一页历史消息并 prepend 至列表，不丢失已加载的新消息

#### Scenario: 左滑删除会话

- **WHEN** 用户在会话列表左滑某会话并点击删除
- **THEN** 系统 SHALL 弹出 `van-dialog` 确认
- **AND** 确认后删除该会话
