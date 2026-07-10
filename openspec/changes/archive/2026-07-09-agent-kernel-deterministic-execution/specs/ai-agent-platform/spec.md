## MODIFIED Requirements

### Requirement: Chat Agent 对话落账 Tool

Chat Agent SHALL 通过 `create_transaction` Tool 将用户陈述的消费/收入写入 `transactions` 表。Tool MUST 复用 `parseAgent` 解析，校验 `amount > 0` 与有效 `categoryId` 后 INSERT；成功后 MUST 异步 RAG 索引。

当 Agent Kernel 启用时，高置信 `record` intent SHALL 由 RecordExecutor 直接落库，MUST NOT 依赖 LLM 是否调用 `create_transaction` Tool。`create_transaction` Tool SHALL 保留供 GeneralExecutor 降级路径与 `/api/transactions/parse` 使用。

#### Scenario: 陈述消费自动落库

- **WHEN** 用户发送「今天花了7块钱吃了个中饭」
- **THEN** 系统 SHALL 写入 expense 记录（经 Kernel RecordExecutor 或 create_transaction Tool）
- **AND** `transactions` 表 SHALL 新增对应行

#### Scenario: Kernel 记账不依赖 LLM Tool 调用

- **WHEN** 用户发送「昨天发工资发了 5000」且 Kernel 启用
- **THEN** RecordExecutor SHALL 直接落库
- **AND** intermediateSteps MUST NOT 要求 LLM 调用 create_transaction 才落库

#### Scenario: 缺金额不落账

- **WHEN** 用户发送「今天吃了中饭」且无金额
- **THEN** Gate SHALL 返回 slot_fill
- **AND** MUST NOT 插入记录

### Requirement: Chat Prompt 聚合工具路由

Chat Agent 系统 Prompt SHALL 规定：用户问总支出/总收入时 MUST 调用 `get_monthly_spending_summary`（首选）或读取 `get_budget_status.totalSpent`；问类目排名用 `get_category_breakdown`；问账单明细用 `query_transactions`；禁止未调用 SQL Tool 即回答具体金额。口语时间（上周、近7天、今年）SHALL 映射为 `relativePeriod`，禁止 LLM 自行推算日期。

当 Agent Kernel 启用时，查账聚合 SHALL 由 QueryExecutor 服务端执行（与现有 enforceSpendingQueryReply 行为等价或合并），LLM 仅负责组织回复。

#### Scenario: 本月花费路由

- **WHEN** 用户消息含「这个月花了多少」「本月支出」等总花费意图
- **THEN** QueryExecutor 或 Agent SHALL 使用 SQL 聚合
- **AND** 回复金额 SHALL 等于数据库聚合结果

## ADDED Requirements

### Requirement: Agent Kernel 模块布局

系统 SHALL 在 `backend/src/ai/kernel/` 实现 Router、Executor、Gate、Session、Composer 模块，并通过 `orchestrator.orchestrateChat` 接入。原 `chatAgent` MAY 作为 GeneralExecutor 降级路径保留。

#### Scenario: orchestrator 路由 Kernel

- **WHEN** 客户端调用 POST `/api/ai/chat`
- **THEN** orchestrator SHALL 调用 `kernel.chatTurn` 而非直接 `runChatAgent`（Kernel 启用时）
