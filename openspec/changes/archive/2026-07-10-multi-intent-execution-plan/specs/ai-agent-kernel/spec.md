## MODIFIED Requirements

### Requirement: IntentRouter 与 Detector 注册

IntentRouter SHALL 通过可注册 Detector 将用户消息与 `ResolvedContext` 映射为 `RoutedIntent`（含 `kind`、`confidence`、`payload`）。Detector SHALL 至少包含：record、spending_query、spending_detail、confirm_pending、reject_pending、destructive_write、budget_write、category_write、slot_resume。Router SHALL 优先处理 session 内 pending 与 slotFill 续填。当 `DETAIL_HINT` 且（`ResolvedContext.isFollowUp` 或 `lastTopic` 为 spending 相关）时，Router SHALL 输出 `spending_detail` 且 MUST NOT 输出 `record`。

Pipeline SHALL 在单段路由之前或之外，通过 `buildExecutionPlan` 对多段消息生成 `ExecutionPlan`；整句高置信 `record` MUST NOT 阻止多段 plan 构建。

#### Scenario: 有待确认 pending 时优先 confirm

- **WHEN** session 存在未过期 pending 且用户发送「确认」
- **THEN** Router SHALL 输出 `confirm_pending` intent
- **AND** MUST NOT 将消息当作新查账意图

#### Scenario: 跟进明细优先于记账

- **WHEN** `lastTopic.intent` 为 spending 相关且用户发送「其中午餐罗列明细」
- **THEN** Router SHALL 输出 `spending_detail` confidence high
- **AND** MUST NOT 输出 `record`

#### Scenario: 逗号分隔多笔记账走 ExecutionPlan

- **WHEN** 用户发送「中午吃饭7元，下午咖啡6块」
- **THEN** Pipeline SHALL NOT 将整句作为单笔 record 直接 executeRecord
- **AND** SHALL 通过 ExecutionPlan 执行至少 2 个 record 步骤

## ADDED Requirements

### Requirement: 多段回复 Composer

ResponseComposer SHALL 将多步 `ExecutionResult[]` 组织为分段自然语言回复：先列成功项，再列只读查询结果，最后列待确认或追问。Composer MUST NOT 仅报告最后一笔结果而忽略前序成功步骤。

#### Scenario: 两笔记账汇总回复

- **WHEN** executePlan 成功落库 2 笔 record
- **THEN** reply SHALL 提及两笔金额与类目
