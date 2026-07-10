## ADDED Requirements

### Requirement: AI 助手会话进入时创建

用户每次导航进入 `/ai`（含从其他 Tab 切回）时，前端 SHALL 创建一个新的空会话上下文（分配新 `sessionId`，清空当前消息列表），旧会话 SHALL 保留在历史列表中。同一会话上下文内用户发送的多条消息 MUST 复用同一 `sessionId`，MUST NOT 每条消息创建新会话。

用户点击侧栏「新对话」或删除当前正在使用的会话后，系统 SHALL 按上述规则另开新会话。

#### Scenario: 同会话多轮问答

- **WHEN** 用户在 AI 助手页连续发送「本月花了多少」与「那餐饮呢」
- **THEN** 两条消息 SHALL 写入同一 `sessionId`
- **AND** 历史会话列表 SHALL NOT 因第二条消息新增一条会话记录

#### Scenario: 进入路由新会话

- **WHEN** 用户从首页 Tab 切换到 AI 助手 Tab
- **THEN** 系统 SHALL 展示新的空对话（新 `sessionId`）
- **AND** 此前未删除的旧会话 SHALL 仍出现在历史列表

#### Scenario: 选择历史会话

- **WHEN** 用户在侧栏点击某历史会话
- **THEN** 系统 SHALL 加载该会话消息并复用其 `sessionId` 继续对话

### Requirement: 会话标题取自首条用户消息

当会话首条用户消息写入时，若 `ai_chat_sessions.title` 仍为默认「新对话」，系统 SHALL 将其更新为该消息文本的前 5 个字符（UTF-8 字符计，不足 5 取全部）；后续消息 MUST NOT 覆盖已有标题。

#### Scenario: 首条消息定标题

- **WHEN** 用户在新会话首条发送「本月餐饮花了多少」
- **THEN** 会话标题 SHALL 变为「本月餐饮花了」
- **AND** 侧栏列表 SHALL 显示该标题

#### Scenario: 后续消息不改标题

- **WHEN** 用户在同会话发送第二条消息
- **THEN** 会话标题 SHALL 保持首条消息截取结果不变

## MODIFIED Requirements

### Requirement: AI 助手前端入口

前端 SHALL 提供 `AiAssistantView.vue`（独立 Tab）与可复用 `AiQuickAsk.vue`（嵌入首页、报告页、预算页）。底部 Tab 栏 SHALL 包含「AI 助手」入口。AI 助手页加载会话历史时 SHALL 使用分页 API，首屏展示最新消息，并支持向上滚动加载更早消息。AI 助手页 SHALL 符合 `frontend-mobile-ui` 中 Vant 4 与移动端布局要求。会话列表删除 SHALL 使用 `van-swipe-cell` 左滑露出删除操作，并经 `van-dialog` 确认后执行。

用户发送新消息时，`AiAssistantView` SHALL 调用 `POST /api/ai/chat` 并设置 `stream: true`，通过 SSE 接收 `token` 事件并逐步更新当前 assistant 气泡内容；用户 MUST 能感知打字机式逐字/逐段出现（非等待完成后一次性跳变）。`done` 事件到达后 SHALL 处理 `actionResults` 与会话刷新，且 MUST NOT 用完整 `content` 覆盖已流式渲染的文本（除非内容不一致需校正）。

#### Scenario: 访问 AI 助手 Tab

- **WHEN** 用户点击底部「AI 助手」
- **THEN** 路由导航至 `/ai` 并展示聊天界面

#### Scenario: 流式打字机效果

- **WHEN** 用户在 AI 助手页发送消息
- **THEN** assistant 回复 SHALL 在生成过程中逐步显示
- **AND** 用户 SHALL 能观察到文字逐步出现，而非整段瞬间出现

#### Scenario: 向上加载更早消息

- **WHEN** 用户在某会话中向上滚动至顶部且仍有更早消息
- **THEN** 前端 SHALL 请求上一页历史消息并 prepend 至列表，不丢失已加载的新消息

#### Scenario: 左滑删除会话

- **WHEN** 用户在会话列表左滑某会话并点击删除
- **THEN** 系统 SHALL 弹出 `van-dialog` 确认
- **AND** 确认后删除该会话
