## MODIFIED Requirements

### Requirement: Agent Kernel 对话入口

系统 SHALL 在 `backend/src/ai/kernel/` 保留 Executor、Gate、Session 实现，对话编排 SHALL 委托 `backend/src/ai/pipeline/runChatTurn()`。Pipeline SHALL 在 Intent 之前调用 Memory 阶段；IntentRouter SHALL 接收 `ResolvedContext` 与 `ConversationState`。内核执行顺序：Memory → 加载 ConversationState → IntentRouter → ActionGate → Executor → ResponseComposer → Persist（含 lastTopic）。

#### Scenario: 单轮 chat 经 Pipeline 编排 Kernel

- **WHEN** 用户 POST `/api/ai/chat` 发送消息
- **THEN** 请求 SHALL 经 `pipeline.runChatTurn(userId, sessionId, message)` 处理
- **AND** 返回 `{ reply, actionResults, sessionId, ... }` 与现有 API 契约兼容

### Requirement: IntentRouter 与 Detector 注册

IntentRouter SHALL 通过可注册 Detector 将用户消息与 `ResolvedContext` 映射为 `RoutedIntent`（含 `kind`、`confidence`、`payload`）。Detector SHALL 至少包含：record、spending_query、**spending_detail**、confirm_pending、reject_pending、destructive_write、budget_write、category_write、slot_resume。Router SHALL 优先处理 session 内 pending 与 slotFill 续填。当 `DETAIL_HINT` 且（`ResolvedContext.isFollowUp` 或 `lastTopic` 为 spending 相关）时，Router SHALL 输出 `spending_detail` 且 MUST NOT 输出 `record`。

#### Scenario: 有待确认 pending 时优先 confirm

- **WHEN** session 存在未过期 pending 且用户发送「确认」
- **THEN** Router SHALL 输出 `confirm_pending` intent
- **AND** MUST NOT 将消息当作新查账意图

#### Scenario: 记账陈述高置信

- **WHEN** 用户发送「昨天发工资发了 5000」且无 spending follow-up 上下文
- **THEN** Router SHALL 输出 `record` intent 且 confidence 为 high
- **AND** MUST NOT 输出 `spending_query`

#### Scenario: 跟进明细优先于记账

- **WHEN** `lastTopic.intent` 为 spending 相关且用户发送「其中午餐罗列明细」
- **THEN** Router SHALL 输出 `spending_detail` confidence high
- **AND** MUST NOT 输出 `record`

## ADDED Requirements

### Requirement: QueryDetailExecutor

Kernel/Pipeline Execute 阶段 SHALL 提供 `spending_detail` Executor，根据 `ResolvedContext` 继承的 `period` 与 `category` 查询 `transactions` 并格式化明细列表。该 Executor SHALL 经 ReadActionGate 自动执行。

#### Scenario: 本月午餐明细

- **WHEN** Router 输出 `spending_detail` 且 `lastTopic.period` 为本月、`category` 为午餐
- **THEN** QueryDetailExecutor SHALL 返回该周期午餐类目下的交易列表
- **AND** actionResults MAY 含只读查询成功标记
