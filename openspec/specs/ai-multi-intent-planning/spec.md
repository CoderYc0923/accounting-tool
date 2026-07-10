# ai-multi-intent-planning

## Purpose

定义一句话多操作的 IntentPlanner：分段、ExecutionPlan、非阻塞执行与 Planner 兜底链。

## Requirements

### Requirement: 消息分段 Segmenter

系统 SHALL 在 `pipeline/planner/segmentMessage.ts` 按标点与连接词将用户消息切分为 `Segment[]`。切分 SHALL 支持 `，` `,` `；` `。` 及段首 `然后` `还有` `另外` `以及`。段间 SHALL 继承共享时间上下文（如前段含「今天」则后段默认同日）。无标点时，若句首含并列相对日期（如「昨天和今天都…都花了30」）且共享单一金额，SHALL 按日期拆分为多段记账文本。

#### Scenario: 逗号分隔两笔记账

- **WHEN** 用户输入「今天中午花了7元吃饭，下午咖啡6块」
- **THEN** Segmenter SHALL 产出至少 2 个非空片段
- **AND** 每段 SHALL 保留足够原文供 routeIntent

#### Scenario: 单段不强行切分

- **WHEN** 用户输入「今天奶茶7元」
- **THEN** Segmenter SHALL 产出 1 个片段

#### Scenario: 双日期合并句拆分为两笔

- **WHEN** 用户输入「昨天和今天都喝了下午茶都花了30」
- **THEN** Segmenter SHALL 产出 2 个片段
- **AND** 每段 SHALL 含各自日期与金额 30

### Requirement: ExecutionPlan 构建

`buildExecutionPlan()` SHALL 在 Intent 执行前产出 `ExecutionPlan`：`mode`（single|multi）、`steps[]`（含 index、sourceText、intent）、`plannerSource`（rule|llm|fallback）。构建 SHALL 按序尝试：L0 规则分段+逐段路由；L1 `mightBeMultiIntent` 或启发式多金额时 LLM `planIntents`；L2 LLM 失败时 fallback 单段或标记 unrecognized 段。

#### Scenario: 规则路径两笔记账

- **WHEN** 两段均路由为 `record`
- **THEN** plan.mode SHALL 为 `multi`
- **AND** plannerSource SHALL 为 `rule`
- **AND** MUST NOT 要求整句为 general+low

#### Scenario: LLM 拆句失败降级

- **WHEN** LLM Planner 超时或返回无效 JSON
- **THEN** 系统 SHALL fallback 至 L2 行为
- **AND** MUST NOT 因 Planner 失败而整句误记单笔

### Requirement: 非阻塞顺序执行

`executePlan()` SHALL 按 steps 顺序执行。只读步骤 SHALL 立即执行。写步骤 Gate 为 `executed` 时 SHALL 立即落库。任一步 `slot_fill`、`preview` 或 `unrecognized` SHALL NOT 阻止后续只读或 general 步骤执行。已成功步骤 MUST NOT 因后序失败回滚。

#### Scenario: 两笔记账均高置信

- **WHEN** plan 含 2 个 record 步骤且均 Gate executed
- **THEN** 系统 SHALL 创建 2 笔 transaction
- **AND** actionResults SHALL 含 2 个 `transaction_created` success

#### Scenario: 第三段未识别

- **WHEN** plan 含 3 段且前两段 record 成功、第三段 unrecognized
- **THEN** 前两笔 SHALL 已落库
- **AND** reply SHALL 追问第三段意图

### Requirement: Preview 策略 A

多步写操作中，高置信 `executed` 的步骤 SHALL 立即落库。仅**最后一个**需要 preview 的写步骤 SHALL 写入 `session.pending`。中间步骤若需 preview SHALL 在 reply 说明但不落库。

#### Scenario: 前两笔自动第三笔 preview

- **WHEN** 三笔 record 中前两笔高置信、第三笔 preview
- **THEN** 前两笔 SHALL 已写入数据库
- **AND** pending SHALL 仅含第三笔 preview
