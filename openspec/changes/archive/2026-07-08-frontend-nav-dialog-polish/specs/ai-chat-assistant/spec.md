## MODIFIED Requirements

### Requirement: AI 助手前端入口

前端 SHALL 提供 `AiAssistantView.vue`（独立 Tab）与可复用 `AiQuickAsk.vue`（嵌入首页、报告页、预算页）。底部 Tab 栏 SHALL 包含「AI 助手」入口。AI 助手页加载会话历史时 SHALL 使用分页 API，首屏展示最新消息，并支持向上滚动加载更早消息。AI 助手页 SHALL 符合 `frontend-mobile-ui` 中 Vant 4 与移动端布局要求。会话列表删除 SHALL 使用 `van-swipe-cell` 左滑露出删除操作，并经 `van-dialog` 确认后执行。

#### Scenario: 访问 AI 助手 Tab

- **WHEN** 用户点击底部「AI 助手」
- **THEN** 路由导航至 `/ai` 并展示聊天界面

#### Scenario: 流式输出

- **WHEN** 用户在 AI 助手页发送消息且客户端 Accept SSE
- **THEN** 响应 SHALL 以流式 token 逐步返回 assistant 内容

#### Scenario: 向上加载更早消息

- **WHEN** 用户在某会话中向上滚动至顶部且仍有更早消息
- **THEN** 前端 SHALL 请求上一页历史消息并 prepend 至列表，不丢失已加载的新消息

#### Scenario: 左滑删除会话

- **WHEN** 用户在会话列表左滑某会话并点击删除
- **THEN** 系统 SHALL 弹出 `van-dialog` 确认
- **AND** 确认后删除该会话
