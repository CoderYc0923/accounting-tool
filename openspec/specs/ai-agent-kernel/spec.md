# ai-agent-kernel

## Purpose

定义 Agent Kernel 对话内核：IntentRouter、Executor、Gate、ConversationState 与 ResponseComposer，实现确定性记账/查账与写操作门禁。

## Requirements

### Requirement: Agent Kernel 对话入口

系统 SHALL 在 `backend/src/ai/kernel/` 保留 Executor、Gate、Session 实现，对话编排 SHALL 委托 `backend/src/ai/pipeline/runChatTurn()`。Pipeline SHALL 在 Intent 之前调用 Memory 阶段；IntentRouter SHALL 接收 `ResolvedContext` 与 `ConversationState`。内核执行顺序：Memory → 加载 ConversationState → IntentRouter → ActionGate → Executor → ResponseComposer → Persist（含 lastTopic）。

#### Scenario: 单轮 chat 经 Pipeline 编排 Kernel

- **WHEN** 用户 POST `/api/ai/chat` 发送消息
- **THEN** 请求 SHALL 经 `pipeline.runChatTurn(userId, sessionId, message)` 处理
- **AND** 返回 `{ reply, actionResults, sessionId, ... }` 与现有 API 契约兼容

### Requirement: IntentRouter 与 Detector 注册

IntentRouter SHALL 通过可注册 Detector 将用户消息与 `ResolvedContext` 映射为 `RoutedIntent`（含 `kind`、`confidence`、`payload`）。Detector SHALL 至少包含：record、spending_query、spending_detail、confirm_pending、reject_pending、destructive_write、budget_write、category_write、slot_resume。Router SHALL 优先处理 session 内 pending 与 slotFill 续填。当 `DETAIL_HINT` 且（`ResolvedContext.isFollowUp` 或 `lastTopic` 为 spending 相关）时，Router SHALL 输出 `spending_detail` 且 MUST NOT 输出 `record`。

Pipeline SHALL 在单段路由之前或之外，通过 `buildExecutionPlan` 对多段消息生成 `ExecutionPlan`；整句高置信 `record` MUST NOT 阻止多段 plan 构建。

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

#### Scenario: 逗号分隔多笔记账走 ExecutionPlan

- **WHEN** 用户发送「中午吃饭7元，下午咖啡6块」
- **THEN** Pipeline SHALL NOT 将整句作为单笔 record 直接 executeRecord
- **AND** SHALL 通过 ExecutionPlan 执行至少 2 个 record 步骤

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
- 用户 Profile `ai_always_confirm_record` 为 true → preview
- 删改类写操作 → 始终 preview
- `matchSource === 'semantic_embedding'` 且语义分数 ≥ 配置阈值 → executed 直接落库
- 其余高置信（如 leaf_keyword）→ executed 直接落库

#### Scenario: 模糊支出 preview

- **WHEN** 用户发送「吃饭 35」且 parse 结果为 default_leaf
- **THEN** Gate SHALL 返回 preview
- **AND** MUST NOT INSERT 直至用户确认

#### Scenario: 明确支出直接落库

- **WHEN** 用户发送「昨天晚上花了 50 吃饭」且 parse 为晚餐 leaf
- **THEN** Gate SHALL 返回 executed
- **AND** 系统 SHALL 直接 INSERT

#### Scenario: 语义命中餐饮直接落库

- **WHEN** 用户发送「今天吃肯德基花了100」且 parse 结果为 `semantic_embedding` 命中「晚餐」且分数 ≥ 阈值
- **THEN** Gate SHALL 返回 executed
- **AND** 系统 SHALL 直接 INSERT 至晚餐叶子类目

### Requirement: IntentRouter 语义边界增强（P2）

IntentRouter SHALL 在 L1 规则对意图分类不确定时（如 general、record/query 边界）调用 `SemanticMatcher.matchIntent` 进行 L2 语义纠正。L1 高置信 intent（destructive、budget、confirm、明确 record/query）MUST NOT 调用 L2。

#### Scenario: L1 明确记账不调用语义意图

- **WHEN** 用户发送「昨天发工资 5000」
- **THEN** Router SHALL 输出 `record` confidence high
- **AND** MUST NOT 调用 SemanticMatcher.matchIntent

#### Scenario: L2 纠正查账边界句

- **WHEN** 用户发送「吃饭花了多少」且 L1 输出 general 或 ambiguous
- **THEN** Router SHALL 在 L2 后输出 `spending_query`
- **AND** QueryExecutor SHALL 处理该请求

### Requirement: Pending 策略 T4

ConversationState.pending SHALL 含 `preview`、`createdAt`、`expiresAt`。默认 TTL SHALL 为 `aiPendingTtlMinutes`（45）。过期 pending SHALL 在用户确认时拒绝执行并提示重新描述。新写操作 intent 与未过期 pending 并存时，系统 SHALL 提醒用户先确认或取消，MUST NOT 静默覆盖 pending。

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

ResponseComposer SHALL 将 `ExecutionResult[]` 组织为自然语言 reply。Composer MAY 使用模板（默认）或 LLM 润色（`AI_COMPOSER_POLISH`）；Composer MUST NOT 决定是否落库或调用写库 SQL。

#### Scenario: 无 LLM 时模板回复

- **WHEN** LLM 不可用且 RecordExecutor 成功落库
- **THEN** Composer SHALL 仍返回含金额、类目、日期的确认 reply

### Requirement: 多段回复 Composer

ResponseComposer SHALL 将多步 `ExecutionResult[]` 组织为分段自然语言回复：先列成功项，再列只读查询结果，最后列待确认或追问。Composer MUST NOT 仅报告最后一笔结果而忽略前序成功步骤。

#### Scenario: 两笔记账汇总回复

- **WHEN** executePlan 成功落库 2 笔 record
- **THEN** reply SHALL 提及两笔金额与类目

### Requirement: QueryDetailExecutor

Kernel/Pipeline Execute 阶段 SHALL 提供 `spending_detail` Executor，根据 `ResolvedContext` 继承的 period 与 `category` 查询 `transactions` 并格式化明细列表。该 Executor SHALL 经 ReadActionGate 自动执行。

#### Scenario: 本月午餐明细

- **WHEN** Router 输出 `spending_detail` 且 `lastTopic` period 为本月、`category` 为午餐
- **THEN** QueryDetailExecutor SHALL 返回该周期午餐类目下的交易列表
- **AND** actionResults MAY 含只读查询成功标记
