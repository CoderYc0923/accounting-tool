## ADDED Requirements

### Requirement: Agent Kernel 对话入口

系统 SHALL 在 `backend/src/ai/kernel/` 实现对话内核，`orchestrator.orchestrateChat` SHALL 路由至 `kernel.chatTurn()`。内核 SHALL 按序执行：加载 ConversationState → IntentRouter → ActionGate → Executor → ResponseComposer → 持久化 state 与 messages。

#### Scenario: 单轮 chat 经 Kernel

- **WHEN** 用户 POST `/api/ai/chat` 发送消息
- **THEN** 请求 SHALL 经 `kernel.chatTurn(userId, sessionId, message)` 处理
- **AND** 返回 `{ reply, actionResults, sessionId, ... }` 与现有 API 契约兼容

### Requirement: IntentRouter 与 Detector 注册

IntentRouter SHALL 通过可注册 Detector 将用户消息映射为 `RoutedIntent`（含 `kind`、`confidence`、`payload`）。Detector SHALL 至少包含：record、spending_query、confirm_pending、reject_pending、slot_resume。Router SHALL 优先处理 session 内 pending 与 slotFill 续填。

#### Scenario: 有待确认 pending 时优先 confirm

- **WHEN** session 存在未过期 pending 且用户发送「确认」
- **THEN** Router SHALL 输出 `confirm_pending` intent
- **AND** MUST NOT 将消息当作新查账意图

#### Scenario: 记账陈述高置信

- **WHEN** 用户发送「昨天发工资发了 5000」
- **THEN** Router SHALL 输出 `record` intent 且 confidence 为 high
- **AND** MUST NOT 输出 `spending_query`

### Requirement: Executor 与 Gate 分离

每个业务意图 SHALL 由独立 Executor 实现；写操作 Executor MUST 经 WriteActionGate，只读 Executor MUST 经 ReadActionGate（自动放行）。Executor 输出 SHALL 统一为 `ExecutionResult`（含 `gateDecision`：executed | slot_fill | preview | rejected）。

#### Scenario: 查账只读自动执行

- **WHEN** Router 输出 `spending_query`
- **THEN** QueryExecutor SHALL 执行 SQL 聚合
- **AND** MUST NOT 要求用户 preview 或 confirm

#### Scenario: 记账高置信直接落库

- **WHEN** RecordExecutor 解析成功且 Gate 判定 executed
- **THEN** 系统 SHALL INSERT `transactions` 行
- **AND** actionResults SHALL 含 `transaction_created` success true

### Requirement: WriteActionGate 记账 Preview 策略 B

WriteActionGate 对记账（record）SHALL 按以下条件决策：

- `amount <= 0` → slot_fill，missing 含 `amount`
- `matchSource === 'default_leaf'` → preview
- Router confidence 为 medium → preview
- 删改类写操作 → 始终 preview
- 其余高置信（如 leaf_keyword）→ executed 直接落库

#### Scenario: 模糊支出 preview

- **WHEN** 用户发送「吃饭 35」且 parse 结果为 default_leaf
- **THEN** Gate SHALL 返回 preview
- **AND** MUST NOT INSERT 直至用户确认

#### Scenario: 明确支出直接落库

- **WHEN** 用户发送「昨天晚上花了 50 吃饭」且 parse 为晚餐 leaf
- **THEN** Gate SHALL 返回 executed
- **AND** 系统 SHALL 直接 INSERT

### Requirement: Pending 策略 T4

ConversationState.pending SHALL 含 `preview`、`createdAt`、`expiresAt`。默认 TTL SHALL 为 `aiPendingTtlMinutes`（45）。过期 pending SHALL 在用户确认时拒绝执行并提示重新描述。新记账 intent 与未过期 pending 并存时，系统 SHALL 提醒用户先确认或取消，MUST NOT 静默覆盖 pending。

#### Scenario: 45 分钟内确认落库

- **WHEN** pending 未过期且用户发送「确认」
- **THEN** ConfirmExecutor SHALL 执行 pending 动作并清 pending

#### Scenario: 过期确认

- **WHEN** pending 已过期且用户发送「确认」
- **THEN** 系统 SHALL NOT 落库
- **AND** reply SHALL 提示预览已过期

#### Scenario: 新记账时提醒 pending

- **WHEN** session 有未过期 pending 且用户发送新的记账陈述
- **THEN** reply SHALL 提醒现有 pending
- **AND** MUST NOT 自动覆盖 pending

### Requirement: ResponseComposer

ResponseComposer SHALL 将 `ExecutionResult[]` 组织为自然语言 reply。Composer MAY 使用模板（P1 默认）或 LLM 润色；Composer MUST NOT 决定是否落库或调用写库 SQL。

#### Scenario: 无 LLM 时模板回复

- **WHEN** LLM 不可用且 RecordExecutor 成功落库
- **THEN** Composer SHALL 仍返回含金额、类目、日期的确认 reply
