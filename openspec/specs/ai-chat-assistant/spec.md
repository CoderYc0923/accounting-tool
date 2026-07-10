# ai-chat-assistant

## Purpose

定义 AI 对话会话 API、Memory 持久化、流式输出及前端 AI 助手入口要求。

## Requirements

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

### Requirement: AI 助手前端入口

前端 SHALL 提供 `AiAssistantView.vue`（独立 Tab）与可复用 `AiQuickAsk.vue`（嵌入首页、报告页、预算页）。底部 Tab 栏 SHALL 包含「AI 助手」入口。AI 助手页加载会话历史时 SHALL 使用分页 API，首屏展示最新消息，并支持向上滚动加载更早消息。AI 助手页 SHALL 符合 `frontend-mobile-ui` 中 Vant 4 与移动端布局要求。会话列表删除 SHALL 使用 `van-swipe-cell` 左滑露出删除操作，并经 `van-dialog` 确认后执行。

用户发送新消息时，`AiAssistantView` SHALL 调用 `POST /api/ai/chat` 并设置 `stream: true`，通过 SSE 接收 `token` 事件并逐步更新当前 assistant 气泡内容。

#### Scenario: 访问 AI 助手 Tab

- **WHEN** 用户点击底部「AI 助手」
- **THEN** 路由导航至 `/ai` 并展示聊天界面

#### Scenario: 流式打字机效果

- **WHEN** 用户在 AI 助手页发送消息
- **THEN** 客户端 SHALL 请求 `stream: true` 并以 SSE 接收回复
- **AND** assistant 气泡内容 SHALL 随 `token` 事件逐步追加显示，用户 SHALL 能感知打字机式逐字/逐段出现
- **AND** `done` 事件 MUST NOT 用完整 `content` 一次性覆盖已流式渲染的文本（除非校验不一致需校正）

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

### Requirement: 新对话交互

用户点击「新对话」时，前端 SHALL 立即清空当前消息、预生成新的 `sessionId`（UUID），并通过 Toast 提示已开始新对话；首条发送的消息 SHALL 携带该 sessionId 并在成功后出现在会话列表中。

#### Scenario: 点击新对话

- **WHEN** 用户在会话侧栏或页面内点击「新对话」
- **THEN** 当前消息区 SHALL 清空
- **AND** 系统 SHALL 显示 Toast 提示
- **AND** 下一条发送的消息 SHALL 创建/绑定新会话

#### Scenario: 新会话出现在列表

- **WHEN** 用户在某会话中发送第一条消息且 API 成功
- **THEN** 会话列表 SHALL 刷新并包含该新会话

### Requirement: AI 创建家庭邀请码复制反馈

当 `actionResults` 含 `{ action: 'family_created', success: true, data: { inviteCode, ... } }` 时，前端 SHALL 展示可复制邀请码的 UI（`van-dialog` 或等价组件），而不仅依赖 Toast 一闪而过。该行为 SHALL 同时适用于 `AiAssistantView`（含 SSE `done`）与 `AiQuickAsk`。

#### Scenario: 助手页创建家庭后弹窗

- **WHEN** 用户在 AI 助手 Tab 对话成功创建家庭
- **THEN** 系统 SHALL 弹出邀请码对话框
- **AND** 用户 SHALL 可一键复制邀请码

#### Scenario: 快捷问答创建家庭后弹窗

- **WHEN** 用户通过 AiQuickAsk 成功创建家庭
- **THEN** 系统 SHALL 同样展示邀请码复制对话框

### Requirement: 对话写操作前端反馈

`AiAssistantView.vue` SHALL 解析响应中的 `actionResults` 并向用户展示操作结果：成功时 Toast；`family_created` 成功时 SHALL 额外唤起邀请码复制对话框；存在 `preview` 且待确认时 SHALL 支持用户回复「确认」继续执行。

`AiQuickAsk.vue` SHALL 对记账、设预算、备份等成功写操作展示 Toast 并触发 dashboard 缓存失效；`family_created` 成功时 SHALL 唤起邀请码复制对话框。

#### Scenario: 助手页落账 Toast

- **WHEN** AiAssistantView 收到 `actionResults` 含成功的 `transaction_created`
- **THEN** 用户 SHALL 看到落账成功反馈

#### Scenario: 快捷问答简单写操作

- **WHEN** AiQuickAsk 触发成功备份
- **THEN** SHALL 显示「备份已创建」Toast

#### Scenario: 创建家庭邀请码可复制

- **WHEN** AI 对话返回成功的 `family_created` 且 `data.inviteCode` 存在
- **THEN** 用户 SHALL 看到邀请码复制对话框
- **AND** MUST NOT 仅依赖 Toast 展示邀请码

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

### Requirement: 对话响应 ragAvailable 字段语义

`POST /api/ai/chat` 与 SSE 流式响应 SHALL 包含布尔字段 `ragAvailable`，表示当前请求是否挂载了 RAG Retriever Tools。`ragAvailable: true` 当且仅当 `CHROMA_URL` 已配置且 Chroma heartbeat 成功；否则为 `false`。月度花费等精确聚合统计 SHALL 不依赖 RAG，在 `ragAvailable: false` 时仍 MUST 通过 SQL Tools 返回准确数据。

#### Scenario: 本地开发无 Chroma

- **WHEN** 后端未配置 `CHROMA_URL` 或 Chroma 不可达
- **THEN** `/api/ai/chat` 响应 SHALL 含 `ragAvailable: false`
- **AND** 用户问「本月花了多少」时 SHALL 仍可通过 SQL Tool 得到正确总额

#### Scenario: 生产环境 Chroma 可用

- **WHEN** `CHROMA_URL` 可达且 heartbeat 成功
- **THEN** 响应 SHALL 含 `ragAvailable: true`
- **AND** chatAgent SHALL 额外挂载 RAG Tools 供语义回忆类问题使用

### Requirement: 月度花费问答准确性

当用户询问当月或指定时间段的总支出/总收入（如「本月花了多少」「上周花了多少」）时，chatAgent MUST 调用 SQL 聚合 Tool（`get_monthly_spending_summary` 或 `get_budget_status` / `get_category_breakdown` 的预聚合字段）并基于返回的 `total` / `totalSpent` / `grandTotal` 回答，MUST NOT 在未调用 SQL Tool 的情况下编造金额。

#### Scenario: 本月总支出

- **WHEN** 用户在本月有 expense 记录且问「我这个月花了多少」
- **THEN** chatAgent SHALL 调用 `get_monthly_spending_summary` 或等价 SQL Tool
- **THEN** 回复中的支出总额 SHALL 与数据库 SUM 一致且大于 0（当有记录时）

#### Scenario: 无支出记录

- **WHEN** 用户本月无任何 expense 记录且问「本月花了多少」
- **THEN** 回复 SHALL 说明本月支出为 0 元
- **AND** 该结论 SHALL 来自 SQL Tool 返回的 `total: 0`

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

### Requirement: Agent Kernel 对话处理

`POST /api/ai/chat` 在 Agent Kernel 启用时 SHALL 经 `kernel.chatTurn` 处理用户消息。Kernel SHALL 保证高置信记账与查账意图由确定性 Executor 执行，LLM 不得单独决定是否落库或查账金额。

#### Scenario: 记账陈述稳定落库

- **WHEN** 用户发送含金额与记账/收入语义的陈述（如「奶茶 18」「发工资 5000」）
- **THEN** 系统 SHALL 在单次请求内完成落库或返回 preview/slot_fill
- **AND** MUST NOT 仅返回「已记录」文字而未写库

#### Scenario: 查账与记账意图不混淆

- **WHEN** 用户发送「昨天晚上花了 50 吃饭」
- **THEN** 系统 SHALL 识别为 record 而非 spending_query
- **AND** MUST NOT 用查账 SQL 覆盖记账回复

### Requirement: ConversationState 会话上下文

系统 SHALL 在 session 级维护 ConversationState（槽位 slotFill、pending preview）。SHALL 持久化至 `ai_chat_sessions.context_json`。

#### Scenario: 跨轮槽位填充

- **WHEN** 用户先说「帮我加个类目」下一条补充「宠物医疗」
- **THEN** Kernel SHALL 合并 slotFill 上下文
- **AND** 字段齐全后执行或继续 Gate

#### Scenario: pending 随 session 保留

- **WHEN** 记账返回 preview 且用户下一条发送「确认」
- **THEN** Kernel SHALL 在同一 session 内完成 confirm 落库
