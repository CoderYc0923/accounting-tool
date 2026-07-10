# ai-agent-platform

## Purpose

定义 LangChain Agent/Chain 分层架构、SQL Tools、模型工厂、降级链及现有 parse/report 能力改造要求。

## Requirements

### Requirement: LangChain Agent 分层架构

系统 SHALL 在 `backend/src/ai/` 下实现 LangChain 分层：modelFactory、SQL Tools、RAG Retriever Tools、parse/chat/report/budget 四个 Agent/Chain，以及 orchestrator 统一入口。`aiService.ts` SHALL 保留为薄门面并委托 orchestrator，以兼容现有路由调用。

#### Scenario: 文本解析走 parseAgent

- **WHEN** 客户端调用 `POST /api/transactions/parse`
- **THEN** 请求经 orchestrator 路由至 parseAgent Chain
- **THEN** 返回结构化 `{ amount, categoryName, type, note, transactionDate }`

#### Scenario: 学习规则优先于 LLM

- **WHEN** 用户输入文本命中 `ai_learning_rules` 且规则启用
- **THEN** parseAgent 链路 SHALL 在调用 LLM 前返回规则匹配结果
- **AND** 结果 SHALL 经 `resolveToLeafCategory` 尽量解析为二级叶子

### Requirement: parseAgent 叶子类目优先与匹配优先级

parseAgent（及 `create_transaction`）SHALL 通过 `categoryMatcher` 将文本分类到**最具体的二级叶子类目**。匹配 SHALL 遵循固定优先级：**学习规则 > 二级叶子（关键词 / 时段推断 / 文本包含）> SemanticMatcher 语义相似度（L2）> LLM 结构化解析（L3）> 一级分组缩小范围后再匹配子叶 > 系统默认叶子兜底**；当一级分组存在子叶时，MUST NOT 将 `category_id` 指向一级分组行。全部分组（餐饮、交通、购物、居住、娱乐、医疗、人情、收入）SHALL 在配置中具备叶子关键词；支持时段推断的叶子 SHALL 配置 `timeWindows`。L2 语义命中时 `matchSource` SHALL 为 `semantic_embedding`，且 MUST NOT 调用 LLM。L3 LLM 返回结果时，若 L2 已尝试过，系统 MUST NOT 因 `isCategorySupportedByText` 关键词校验失败而否决合理 LLM 类目。

#### Scenario: 中午吃饭归类午餐

- **WHEN** 用户输入「今天中午吃饭 35」
- **THEN** `categoryName` SHALL 为「午餐」
- **AND** `matchLevel` SHALL 为叶子（二级）

#### Scenario: 通勤地铁

- **WHEN** 用户在早高峰时段输入「坐地铁 6 元」或文本含「地铁」
- **THEN** `categoryName` SHALL 为「地铁」而非「交通出行」

#### Scenario: 一级命中后消解到子叶

- **WHEN** 文本仅命中一级「交通出行」且含「滴滴」
- **THEN** 系统 SHALL 在该分组子叶中匹配
- **AND** `categoryName` SHALL 为「打车」

#### Scenario: 语义命中品牌餐饮

- **WHEN** 用户输入「今天吃肯德基花了100」且关键词未命中
- **THEN** parseAgent SHALL 经 SemanticMatcher 将类目解析为餐饮叶子（如「晚餐」）
- **AND** `matchSource` SHALL 为 `semantic_embedding`
- **AND** MUST NOT 调用 LLM

#### Scenario: 无任何命中时叶子兜底

- **WHEN** 支出文本无法匹配任何关键词/时段/语义/LLM 子叶
- **THEN** 系统 SHALL 使用配置的默认支出叶子（如「日用品」）
- **AND** MUST NOT 使用一级分组 ID

#### Scenario: 用户自定义仅一级类目

- **WHEN** 用户自定义类目无 `parent_id` 子节点
- **THEN** 系统 MAY 使用该一级类目 ID 落库

### Requirement: 全类目关键词与时段配置

系统 SHALL 在 `config/categories.ts`（或等价模块）维护：`LEAF_CATEGORY_MATCH`（每个系统叶子关键词 + 可选 `timeWindows`）、`PARENT_CATEGORY_KEYWORDS`（一级分组口语）、`DEFAULT_LEAF_BY_TYPE`（支出/收入默认叶子名）。`SYSTEM_CATEGORIES` 下每个预设叶子 MUST 有至少一条关键词配置。

#### Scenario: 购物子类关键词

- **WHEN** 用户输入「买了洗发水 30」
- **THEN** categoryMatcher SHALL 匹配叶子「日用品」或更具体子叶（若关键词命中）

#### Scenario: 非餐饮时段推断

- **WHEN** 文本含「打车」或深夜时段 + 出行语义
- **THEN** categoryMatcher MAY 通过 `timeWindows` 或关键词匹配「打车」叶子

#### Scenario: 配置覆盖所有预设叶子

- **WHEN** 开发者检查 `LEAF_CATEGORY_MATCH` 与 `SYSTEM_CATEGORIES`
- **THEN** 每个 children 名称 SHALL 存在对应配置项

### Requirement: SQL Tool 暴露数据库查询能力

Chat Agent SHALL 通过 LangChain `DynamicStructuredTool` 暴露至少：`queryTransactions`、`getBudgetStatus`、`getCategoryBreakdown`、`getMonthlySpendingSummary`、`listCategories`，以及写 Tools（`createTransaction`、预算/备份、类目/家庭、删改类）。查询与写 Tools MUST 使用参数化查询并限定当前 `userId` 闭包。`queryTransactions` SHALL 仅用于账单明细列表；月度/历史总额统计 MUST 使用 `getMonthlySpendingSummary`、`getBudgetStatus` 或 `getCategoryBreakdown` 的预聚合字段。

#### Scenario: Agent 查询本月餐饮总额

- **WHEN** 用户问「本月餐饮花了多少」
- **THEN** chatAgent SHALL 调用 SQL Tool 并返回基于数据库的准确金额

#### Scenario: Agent 陈述消费时落账

- **WHEN** 用户陈述「奶茶18元」
- **THEN** chatAgent SHALL 调用 `create_transaction` 而非仅文本回复

#### Scenario: Agent 查询本月总支出

- **WHEN** 用户问「本月一共花了多少」或「我这个月花了多少」
- **THEN** chatAgent SHALL 优先调用 `get_monthly_spending_summary`（type=expense，默认当月）
- **THEN** 回复金额 SHALL 等于 Tool 返回的 `total` 字段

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

### Requirement: Chat Agent 预算与备份写 Tools

Chat Agent SHALL 暴露：`set_monthly_budgets`、`set_total_budget`、`set_category_budget`、`apply_budget_suggestions`、`create_backup`。各 Tool MUST 复用 `budgetService` 及既有 budgets / reports backup 业务逻辑，且限定当前 `userId`。`set_total_budget` 与 `set_monthly_budgets` 更新总预算时 MUST 同步 upsert 当月 `budgets`（`category_id=null`）行。

#### Scenario: 对话设置总预算

- **WHEN** 用户说「本月总预算设为 5000」
- **THEN** chatAgent SHALL 调用 `set_total_budget` 或 `set_monthly_budgets`
- **AND** `users.monthly_budget` SHALL 更新为 5000
- **AND** 当月 `budgets` 总预算行（`category_id` 为空）SHALL 同步 upsert

#### Scenario: 对话触发备份

- **WHEN** 用户说「帮我备份一下数据」
- **THEN** chatAgent SHALL 调用 `create_backup`
- **AND** `backups` 表 SHALL 新增一条备份记录

#### Scenario: 对话采纳预算建议

- **WHEN** 用户说「按 AI 建议帮我设置预算」且上下文含建议或 Agent 先生成建议
- **THEN** chatAgent MAY 调用 `apply_budget_suggestions` 写入预算

### Requirement: AI 对话批量设置月度预算

Chat Agent SHALL 暴露 `set_monthly_budgets` Tool，支持在一次调用中设置总预算与多个类目预算。当用户在同一条消息中描述总预算及多个类目金额时，Agent MUST 优先调用该 Tool 而非多次调用 `set_category_budget`。

#### Scenario: 一次性设置总预算与多类目

- **WHEN** 用户发送「总共1500，停车费300，水电300」
- **THEN** chatAgent SHALL 调用 `set_monthly_budgets` 一次
- **AND** `users.monthly_budget` SHALL 为 1500
- **AND** `budgets` 表 SHALL 含当月各类目预算行

#### Scenario: 类目名无法匹配

- **WHEN** 用户提供的类目名在系统中不存在
- **THEN** Tool SHALL 返回失败明细
- **AND** Agent SHALL 引导用户确认类目名称

### Requirement: Chat Agent 类目与家庭写 Tools

Chat Agent SHALL 暴露：`create_category`、`update_category`、`create_family`、`join_family`。创建/加入类 Tool 在必填字段缺失时 MUST 返回 `missing` 供槽位填充，不得写库。`create_family` 的 `name` SHALL 为必填；`monthlyBudget` 保持可选。

#### Scenario: 多轮创建类目

- **WHEN** 用户先说「帮我加个类目」，下一轮补充「宠物医疗，支出，红色」
- **THEN** chatAgent SHALL 在同 session 合并上下文后调用 `create_category`
- **AND** 用户自定义类目 SHALL 创建成功

#### Scenario: 创建家庭

- **WHEN** 用户说「建个家庭群，叫张家」
- **THEN** chatAgent SHALL 调用 `create_family`
- **AND** 响应 SHALL 含邀请码供用户分享

#### Scenario: 创建家庭缺名称

- **WHEN** 用户说「帮我创建家庭」但未提供名称
- **THEN** `create_family` SHALL 返回 `missing: ['name']`
- **AND** Agent SHALL 追问家庭名称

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

### Requirement: 模型降级链

当所选模型不可用或无 Key 时，系统 SHALL 按配置降级：DeepSeek 无 Key → 提示教程；智谱不可用 → parse 降级关键词规则；对话可降级为 SQL-only 模板回复。

#### Scenario: 智谱 Key 未配置时解析仍可用

- **WHEN** `ZHIPU_API_KEY` 未设置且用户输入「麻辣烫18元」
- **THEN** parseAgent SHALL 通过关键词规则返回解析结果

### Requirement: LLM 消费报告文案

`GET /api/reports/ai-report` SHALL 在 SQL 统计数据基础上调用 reportAgent 生成 LLM 解读文案，并将摘要写入 `ai_report_summaries` 及 RAG 索引。SQL 聚合与 LLM narrative 生成 MUST NOT 形成循环调用（`generateConsumptionReport` 与 `runReportAgent` 不得相互重入）。

#### Scenario: 报告含 LLM 解读

- **WHEN** 用户请求月度 AI 报告且 LLM 可用
- **THEN** 响应 SHALL 包含 `narrative` 字段（LLM 生成的中文解读）

#### Scenario: LLM 不可用时快速 fallback

- **WHEN** 用户请求 AI 报告且 LLM 不可用或调用超时
- **THEN** 系统 SHALL 在 30 秒内返回响应
- **AND** `narrative` SHALL 为模板生成的中文摘要（非空）
- **AND** 响应 SHALL 仍包含完整 SQL 统计字段（totalExpense、topCategories 等）

#### Scenario: 无循环调用

- **WHEN** 后端处理 `GET /api/reports/ai-report`
- **THEN** `buildConsumptionReportData`（或等价 SQL 聚合）SHALL 仅执行一次 per 请求
- **AND** MUST NOT 因 `orchestrateReportNarrative` → `runReportAgent` → `generateConsumptionReport` 形成无限递归

### Requirement: get_monthly_spending_summary Tool

系统 SHALL 提供 `get_monthly_spending_summary` LangChain Tool，服务端聚合指定时间段的 expense 或 income 总额与笔数。参数 SHALL 支持：`relativePeriod`（今天/上周/近7天/今年等）、`month`（YYYY-MM）、`year`（YYYY）、`startDate`+`endDate`，以及 `type`（expense | income | both）。日期换算 MUST 在服务端完成（`spendingPeriod`）。返回 JSON MUST 含 `total`（number）、`transactionCount`（number）及 `period` 标签。

#### Scenario: 默认当月支出汇总

- **WHEN** Agent 调用 `get_monthly_spending_summary` 且 `relativePeriod=this_month`
- **THEN** Tool SHALL 返回当前自然月至今的 expense 总额与笔数
- **AND** SQL SHALL 使用 `transaction_date >= start AND transaction_date < endExclusive`

#### Scenario: 指定月份收入汇总

- **WHEN** Agent 调用 `get_monthly_spending_summary` 且 month=`2026-06`、type=`income`
- **THEN** Tool SHALL 返回 2026-06 月 income 的 total 与 transactionCount

### Requirement: Chat Prompt 聚合工具路由

Chat Agent 系统 Prompt SHALL 规定：用户问总支出/总收入时 MUST 调用 `get_monthly_spending_summary`（首选）或读取 `get_budget_status.totalSpent`；问类目排名用 `get_category_breakdown`；问账单明细用 `query_transactions`；禁止未调用 SQL Tool 即回答具体金额。口语时间（上周、近7天、今年）SHALL 映射为 `relativePeriod`，禁止 LLM 自行推算日期。

当 Agent Kernel 启用时，查账聚合 SHALL 由 QueryExecutor 服务端执行（与现有 enforceSpendingQueryReply 行为等价或合并），LLM 仅负责组织回复。

#### Scenario: 本月花费路由

- **WHEN** 用户消息含「这个月花了多少」「本月支出」等总花费意图
- **THEN** QueryExecutor 或 Agent SHALL 使用 SQL 聚合
- **AND** 回复金额 SHALL 等于数据库聚合结果

### Requirement: Agent Kernel 模块布局

系统 SHALL 在 `backend/src/ai/pipeline/` 实现 Memory、Intent、Execute、Output、Persist 阶段，在 `backend/src/ai/kernel/` 保留 Router、Executor、Gate、Session、Composer 作为 Execute 插件实现。`orchestrator.orchestrateChat` SHALL 调用 `pipeline.runChatTurn()`。原 `chatAgent` SHALL 作为 Execute 阶段 `chatAgentAdapter` 降级路径保留，MUST NOT 作为 Kernel 主路径默认编排器。

#### Scenario: orchestrator 路由 Pipeline

- **WHEN** 客户端调用 POST `/api/ai/chat` 且 Kernel 启用
- **THEN** orchestrator SHALL 调用 `pipeline.runChatTurn` 而非直接 `runChatAgent`

#### Scenario: general 降级仍走 chatAgent

- **WHEN** Intent 输出 `general` 低置信
- **THEN** Execute 阶段 SHALL 经 `chatAgentAdapter` 调用 `runChatAgent`
- **AND** chatAgent SHALL 接收 `ResolvedContext.recentMessages` 与 `rollingSummary`

### Requirement: Pipeline 模块布局

系统 SHALL 在 `backend/src/ai/pipeline/` 按阶段划分子目录：`memory/`、`planner/`、`intent/`、`execute/`、`prompts/`、`llm/`、`output/`、`persist/`。每阶段 SHALL 暴露 `index.ts` 单一入口。阶段间耦合 SHALL 仅限于 `pipeline/types.ts` 中定义的类型。

#### Scenario: 新增 Executor 无需改 Memory

- **WHEN** 开发者在 `execute/registry.ts` 注册新 intent handler
- **THEN** Memory 与 Intent 阶段源码 SHALL 无需修改即可路由至该 handler

### Requirement: 环境变量 TOPIC_TTL

系统 SHALL 在 `config/env.ts` 支持 `AI_TOPIC_TTL_MINUTES`，默认值为 **45**（与 `AI_PENDING_TTL_MINUTES` 一致），供 Memory 阶段 `topicExpiry` 使用。

#### Scenario: 默认 TOPIC_TTL

- **WHEN** 未设置 `AI_TOPIC_TTL_MINUTES`
- **THEN** Memory SHALL 使用 45 分钟作为主题过期时间
