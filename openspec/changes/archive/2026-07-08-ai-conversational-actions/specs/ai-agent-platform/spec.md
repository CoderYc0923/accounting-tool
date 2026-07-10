## ADDED Requirements

### Requirement: Chat Agent 对话落账 Tool

Chat Agent SHALL 通过 `create_transaction` Tool 将用户陈述的消费/收入写入 `transactions` 表。Tool MUST 复用 `parseAgent` 解析，校验 `amount > 0` 与有效 `categoryId` 后 INSERT；成功后 MUST 异步 RAG 索引。

#### Scenario: 陈述消费自动落账

- **WHEN** 用户发送「今天花了7块钱吃了个中饭」
- **THEN** chatAgent SHALL 调用 `create_transaction`
- **AND** `transactions` 表 SHALL 新增对应 expense 记录

#### Scenario: 缺金额不落账

- **WHEN** 用户发送「今天吃了中饭」且无金额
- **THEN** Tool SHALL 返回失败且 MUST NOT 插入记录

### Requirement: Chat Agent 预算与备份写 Tools

Chat Agent SHALL 暴露：`set_total_budget`、`set_category_budget`、`apply_budget_suggestions`、`create_backup`。各 Tool MUST 复用既有 budgets / ai budget-apply / reports backup 业务逻辑，且限定当前 `userId`。

#### Scenario: 对话设置总预算

- **WHEN** 用户说「本月总预算设为 5000」
- **THEN** chatAgent SHALL 调用 `set_total_budget`
- **AND** 用户当月总预算 SHALL 更新为 5000

#### Scenario: 对话触发备份

- **WHEN** 用户说「帮我备份一下数据」
- **THEN** chatAgent SHALL 调用 `create_backup`
- **AND** `backups` 表 SHALL 新增一条备份记录

#### Scenario: 对话采纳预算建议

- **WHEN** 用户说「按 AI 建议帮我设置预算」且上下文含建议或 Agent 先生成建议
- **THEN** chatAgent MAY 调用 `apply_budget_suggestions` 写入预算

### Requirement: Chat Agent 类目与家庭写 Tools

Chat Agent SHALL 暴露：`create_category`、`update_category`、`create_family`、`join_family`。创建/加入类 Tool 在必填字段缺失时 MUST 返回 `missing` 供槽位填充，不得写库。

#### Scenario: 多轮创建类目

- **WHEN** 用户先说「帮我加个类目」，下一轮补充「宠物医疗，支出，红色」
- **THEN** chatAgent SHALL 在同 session 合并上下文后调用 `create_category`
- **AND** 用户自定义类目 SHALL 创建成功

#### Scenario: 创建家庭

- **WHEN** 用户说「建个家庭群，叫张家」
- **THEN** chatAgent SHALL 调用 `create_family`
- **AND** 响应 SHALL 含邀请码供用户分享

#### Scenario: 加入家庭

- **WHEN** 用户提供有效邀请码要求加入
- **THEN** chatAgent SHALL 调用 `join_family`
- **AND** 用户 SHALL 成为该家庭成员

### Requirement: Chat Agent 破坏性写 Tools

Chat Agent SHALL 暴露：`update_transaction`、`delete_transaction`、`delete_category`、`remove_family_member`。上述 Tool MUST 要求 `confirmed: true` 或等效用户确认后才执行；执行前 SHOULD 返回含目标详情的 `preview`。

#### Scenario: 确认后删除账单

- **WHEN** 用户确认删除已预览的账单
- **THEN** `delete_transaction` SHALL 软删除该记录

#### Scenario: 未确认不删除

- **WHEN** 用户首次要求删除但未确认
- **THEN** Tool MUST NOT 删除
- **AND** SHALL 返回 preview 待确认

## MODIFIED Requirements

### Requirement: SQL Tool 暴露数据库查询能力

Chat Agent SHALL 通过 LangChain `DynamicStructuredTool` 暴露至少：`queryTransactions`、`getBudgetStatus`、`getCategoryBreakdown`、`listCategories`，以及分阶段注册的写 Tools（`createTransaction`、预算/备份、类目/家庭、删改类）。查询与写 Tools MUST 使用参数化查询并限定当前 `userId` 闭包。

#### Scenario: Agent 查询本月餐饮总额

- **WHEN** 用户问「本月餐饮花了多少」
- **THEN** chatAgent SHALL 调用 SQL 查询 Tool 并返回准确金额

#### Scenario: Agent 陈述消费时落账

- **WHEN** 用户陈述「奶茶18元」
- **THEN** chatAgent SHALL 调用 `create_transaction` 而非仅文本回复
