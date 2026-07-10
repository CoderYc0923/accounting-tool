## ADDED Requirements

### Requirement: AI 助手移动端布局

`AiAssistantView.vue` SHALL 在 375px 移动视口下保证消息输入区始终可见且不被底部 TabBar 或 home indicator 遮挡；布局 SHALL 使用 flex 列（消息区 `flex-1` 滚动 + 底部固定输入区），并使用 `100dvh`（回退 `100vh`）及 `.safe-bottom` 处理安全区。

#### Scenario: 输入框不被 TabBar 遮挡

- **WHEN** 用户在 iPhone 类设备打开 AI 助手页
- **THEN** 输入框与发送按钮 SHALL 完全位于 TabBar 上方且可点击

#### Scenario: 消息区滚动正常

- **WHEN** 会话消息超过一屏
- **THEN** 消息列表 SHALL 在中间区域滚动，输入条保持固定于底部

### Requirement: AI 助手 Vant 组件一致性

AI 助手页 SHALL 对空态、加载态、会话列表、侧栏弹层使用 Vant 4 组件（如 `van-empty`、`van-loading`、`van-cell-group`、`van-nav-bar`）；MUST NOT 使用无效的 safe-area class 名。

#### Scenario: 空对话态

- **WHEN** 用户进入无消息的新对话
- **THEN** 页面 SHALL 展示 `van-empty` 或等价 Vant 空态组件

#### Scenario: 会话侧栏

- **WHEN** 用户打开会话列表弹层
- **THEN** 列表 SHALL 使用 `van-cell-group`/`van-cell` 展示会话项

### Requirement: 新对话交互

用户点击「新对话」时，前端 SHALL 立即清空当前消息、预生成新的 `sessionId`（UUID），并通过 Toast 提示已开始新对话；首条发送的消息 SHALL 携带该 sessionId 并在成功后出现在会话列表中。

#### Scenario: 点击新对话

- **WHEN** 用户在会话侧栏或页面内点击「新对话」
- **THEN** 当前消息区 SHALL 清空
- **AND** 系统 SHALL 显示 Toast 提示
- **AND** 下一条发送的消息 SHALL 创建/绑定新会话

#### Scenario: 新会话出现在列表

- **WHEN** 用户在新对话中发送第一条消息且 API 成功
- **THEN** 会话列表 SHALL 刷新并包含该新会话

## MODIFIED Requirements

### Requirement: AI 助手前端入口

前端 SHALL 提供 `AiAssistantView.vue`（独立 Tab）与可复用 `AiQuickAsk.vue`（嵌入首页、报告页、预算页）。底部 Tab 栏 SHALL 包含「AI 助手」入口。AI 助手页加载会话历史时 SHALL 使用分页 API，首屏展示最新消息，并支持向上滚动加载更早消息。AI 助手页 SHALL 符合 `frontend-mobile-ui` 中 Vant 4 与移动端布局要求。

#### Scenario: 访问 AI 助手 Tab

- **WHEN** 用户点击底部「AI 助手」
- **THEN** 路由导航至 `/ai` 并展示聊天界面

#### Scenario: 流式输出

- **WHEN** 用户在 AI 助手页发送消息且客户端 Accept SSE
- **THEN** 响应 SHALL 以流式 token 逐步返回 assistant 内容

#### Scenario: 向上加载更早消息

- **WHEN** 用户在某会话中向上滚动至顶部且仍有更早消息
- **THEN** 前端 SHALL 请求上一页历史消息并 prepend 至列表，不丢失已加载的新消息
