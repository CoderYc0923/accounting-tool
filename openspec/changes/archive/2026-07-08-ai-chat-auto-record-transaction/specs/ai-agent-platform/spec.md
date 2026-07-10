## ADDED Requirements

### Requirement: Chat Agent 对话落账 Tool

Chat Agent SHALL 通过 LangChain `DynamicStructuredTool` 暴露 `create_transaction` Tool。当用户以陈述句描述消费或收入（非纯查询）时，Agent MUST 调用该 Tool 完成解析与持久化。Tool MUST 内部复用 `parseAgent` 解析逻辑，并将有效结果写入 `transactions` 表（参数化 SQL，`userId` 闭包隔离）。落账成功后 MUST 异步触发 RAG 索引（与 `POST /api/transactions` 一致）。

Tool MUST NOT 在 `amount <= 0` 或无法解析类目时写入数据库，并 SHALL 返回可读的失败原因供 Agent 引导用户补充信息。

#### Scenario: 对话描述消费自动落账

- **WHEN** 用户通过 Chat Agent 发送「今天花了7块钱吃了个中饭」
- **THEN** chatAgent SHALL 调用 `create_transaction` Tool
- **AND** 系统 SHALL 在 `transactions` 表插入一条 `type=expense`、金额为 7 的记录
- **AND** 记录的 `category_id` SHALL 对应解析出的餐饮（或等价）类目

#### Scenario: 解析失败不落账

- **WHEN** 用户发送「今天吃了中饭」（无金额）
- **THEN** `create_transaction` Tool SHALL 返回失败且 MUST NOT 插入记录
- **AND** Agent 回复 SHALL 引导用户补充金额而非声称已记录

#### Scenario: 落账后 RAG 索引

- **WHEN** `create_transaction` Tool 成功插入账单
- **THEN** 系统 SHALL 异步调用 `indexTransactionById` 索引该交易

## MODIFIED Requirements

### Requirement: SQL Tool 暴露数据库查询能力

Chat Agent SHALL 通过 LangChain `DynamicStructuredTool` 暴露至少：`queryTransactions`、`getBudgetStatus`、`getCategoryBreakdown`、`listCategories`、**`createTransaction`**。查询类 Tool MUST 使用参数化查询并限定当前 `userId`；`createTransaction` MUST 在同一 `userId` 闭包下写入账单。

#### Scenario: Agent 查询本月餐饮总额

- **WHEN** 用户问「本月餐饮花了多少」
- **THEN** chatAgent SHALL 调用 SQL Tool 并返回基于数据库的准确金额

#### Scenario: Agent 陈述消费时落账

- **WHEN** 用户说「奶茶18元」而非提问
- **THEN** chatAgent SHALL 调用 `create_transaction` 而非仅文本回复
