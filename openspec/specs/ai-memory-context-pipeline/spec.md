# ai-memory-context-pipeline

## Purpose

定义 Memory Context Pipeline：ResolvedContext、lastTopic、TOPIC_TTL、滚动摘要、可插拔六阶段编排与 spending_detail 执行。

## Requirements

### Requirement: Pipeline 对话主路径

系统 SHALL 在 `backend/src/ai/pipeline/` 实现可插拔对话 Pipeline，经 `runChatTurn()` 编排以下阶段：Memory → **Plan**（`buildExecutionPlan`）→ Intent/Execute（`executePlan` 或单步）→ Output → Persist。`orchestrator.orchestrateChat` SHALL 调用 Pipeline 入口（Kernel 启用时）。多段消息 MUST 经 ExecutionPlan 执行，MUST NOT 仅在 `general+low` 时拆句。各阶段 SHALL 仅通过 `PipelineContext` 与 `ResolvedContext` 传递数据，MUST NOT 跨阶段直接访问其他阶段内部实现。

#### Scenario: 单轮 chat 经 Pipeline

- **WHEN** 用户 POST `/api/ai/chat` 且 Kernel 启用
- **THEN** 请求 SHALL 经 `pipeline.runChatTurn()` 处理
- **AND** 返回契约 SHALL 与现有 `{ reply, actionResults, sessionId, ... }` 兼容

#### Scenario: 多笔记账不经 general 降级

- **WHEN** 用户一句含两笔记账且 Pipeline 启用
- **THEN** 系统 SHALL 在 Plan 阶段拆句
- **AND** MUST NOT 要求先落入 chatAgent general 路径

#### Scenario: 阶段可插拔注册

- **WHEN** 开发者新增 `execute/registry.ts` 中注册的 Executor
- **THEN** Pipeline SHALL 在不修改 Memory/Intent 阶段源码的情况下路由至该 Executor

### Requirement: Memory 模块与 ResolvedContext

Memory 阶段 SHALL 在 Intent 之前执行，输出 `ResolvedContext`，至少包含：`sessionId`、`entry`（`ai_tab` | `quick_ask`）、`lastTopic`、`isFollowUp`、`isAmbiguous`、`topicExpired`、`recentMessages`（最多 `AI_CHAT_MEMORY_WINDOW` 条）、`rollingSummary`（若存在）。

Memory 解析 SHALL 按序尝试：读取 `context_json.lastTopic` → 指代词检测 → TOPIC_TTL 过期判断 → 扫描最近 user 消息重建主题 →（可选）轻量 LLM JSON 槽位 → 标记 ambiguous。

#### Scenario: 历史会话切回重建主题

- **WHEN** 用户切回历史会话且 `context_json` 无 `lastTopic`
- **AND** 最近消息含「本月消费分析」类查账内容
- **THEN** Memory SHALL 从最近消息推断 `lastTopic.intent` 为 spending 相关
- **AND** Intent 阶段 SHALL 可消费该 `ResolvedContext`

#### Scenario: 快捷入口不继承历史

- **WHEN** 用户经 `/api/ai/chat/quick` 或 `entry=quick_ask` 提问
- **THEN** Memory SHALL 设置 `isFollowUp=false`
- **AND** MUST NOT 加载会话历史或继承 `lastTopic`

### Requirement: lastTopic 与 context_json 持久化

`ai_chat_sessions.context_json` SHALL 支持 `lastTopic` 对象：`intent`、`relativePeriod`/`month`/`year`（可选）、`category`（可选）、`updatedAt`（ISO）。查账/消费分析/明细查询成功执行后，Persist 阶段 SHALL 更新 `lastTopic`。`pending` 与 `slotFill` 行为 SHALL 保持兼容。

#### Scenario: 查账成功后写 lastTopic

- **WHEN** 用户问「本月花了多少」且 QueryExecutor 成功返回
- **THEN** Persist SHALL 写入 `lastTopic` 含 `intent=spending_query`、对应 period、`updatedAt`

#### Scenario: 消费分析后跟进类目

- **WHEN** 上一轮 `lastTopic.intent` 为 `spending_analysis` 且 period 为本月
- **AND** 用户追问「其中午餐明细」
- **THEN** Memory SHALL 继承 period 与类目「午餐」
- **AND** Intent SHALL 输出 `spending_detail` 而非 `record`

### Requirement: TOPIC_TTL 上下文过期

系统 SHALL 支持 `AI_TOPIC_TTL_MINUTES`（默认 **45**，与 `AI_PENDING_TTL_MINUTES` 一致）。当 `now - lastTopic.updatedAt` 超过 TTL 且用户消息含指代词且无法从本轮单独确定 period/category 时，Memory SHALL 设置 `topicExpired=true` 且 `isAmbiguous=true`；Output SHALL 返回简短场景化澄清，MUST NOT 静默继承过期 `lastTopic`。

#### Scenario: 过期指代追问澄清

- **WHEN** `lastTopic.updatedAt` 早于 TTL 且用户发送「其中午餐呢」
- **THEN** 系统 SHALL NOT 使用过期 period 直接查账
- **AND** reply SHALL 询问用户意图（查明细 vs 记账）而非 slot_fill 金额

#### Scenario: 未过期指代继承

- **WHEN** `lastTopic` 在 TTL 内且用户发送「其中午餐呢」
- **THEN** Memory SHALL 继承 `lastTopic` period
- **AND** Intent SHALL 结合类目「午餐」路由至 spending 相关 intent

### Requirement: 滚动摘要 rollingSummary

当会话消息总数超过 `AI_CHAT_MEMORY_WINDOW`（默认 20）时，系统 SHALL 将更早消息异步滚入 `context_json.rollingSummary`，并记录 `rollingSummaryUpTo`（最后纳入摘要的消息 id）。近期 `AI_CHAT_MEMORY_WINDOW` 条消息 SHALL 保持原文注入。完整消息 SHALL 仍存于 `ai_chat_messages`。

#### Scenario: 超窗口触发摘要

- **WHEN** 某会话已有 25 条消息且用户继续发送
- **THEN** 第 26 轮处理完成后 SHALL 异步更新 `rollingSummary` 覆盖最早超出窗口的消息
- **AND** `recentMessages` SHALL 仍仅含最近 20 条

#### Scenario: Kernel 路径不依赖摘要

- **WHEN** Kernel 确定性 Executor 处理 follow-up 查账
- **THEN** 决策 SHALL 基于 `lastTopic` 与规则
- **AND** MUST NOT 要求 `rollingSummary` 存在方可执行

### Requirement: 澄清策略

当 Memory 标记 `isAmbiguous=true` 且规则链无法解析时，Output SHALL 最多输出 **一次** 简短澄清。澄清话术 MUST 区分查账明细与记账场景，MUST NOT 对查账跟进使用「请问具体金额是多少？」类记账 slot_fill 话术。

#### Scenario: 明细 vs 记账歧义澄清

- **WHEN** 用户发送「午餐罗列一下」且无有效 `lastTopic` 且含类目词
- **THEN** reply SHALL 询问是「罗列账单明细」还是「记一笔午餐」

### Requirement: spending_detail 执行

Pipeline Execute 阶段 SHALL 注册 `spending_detail` Executor，对继承的 period 与 `category` 调用 SQL 查询交易明细并格式化回复。Intent 在 `DETAIL_HINT` + follow-up/spending lastTopic 时 SHALL 输出 `spending_detail` 高置信，MUST NOT 输出 `record`。

#### Scenario: 午餐明细罗列

- **WHEN** 用户先问本月消费分析后追问「其中午餐里面帮我罗列一下明细」
- **AND** `lastTopic` 有效且未过期
- **THEN** 系统 SHALL 返回本月午餐类目下的交易明细列表
- **AND** MUST NOT 回复「请问具体金额是多少？」

### Requirement: Plan 阶段段间上下文继承

Memory 阶段输出的 `ResolvedContext` SHALL 供 `buildExecutionPlan` 使用。分段路由时，若前段已解析日期/主题，后段无显式日期 SHALL 继承前段 temporal 上下文。查账段（含「本月」「多少」等）MUST NOT 继承前段相对日期。

#### Scenario: 第二段继承今天

- **WHEN** 段1 含「今天中午…」、段2 为「下午咖啡6块」
- **THEN** 段2 记账 SHALL 使用同一天日期

#### Scenario: 查账段不继承记账日期

- **WHEN** 段1 为「昨天午饭35」、段2 为「本月花了多少」
- **THEN** 段2 SHALL 保持「本月花了多少」语义
- **AND** MUST NOT 变为「昨天本月花了多少」
