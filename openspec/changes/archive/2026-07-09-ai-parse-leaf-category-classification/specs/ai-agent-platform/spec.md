## MODIFIED Requirements

### Requirement: 文本解析走 parseAgent

系统 SHALL 在 `backend/src/ai/` 下实现 LangChain 分层：modelFactory、SQL Tools、RAG Retriever Tools、parse/chat/report/budget 四个 Agent/Chain，以及 orchestrator 统一入口。`aiService.ts` SHALL 保留为薄门面并委托 orchestrator，以兼容现有路由调用。

#### Scenario: 文本解析走 parseAgent

- **WHEN** 客户端调用 `POST /api/transactions/parse`
- **THEN** 请求经 orchestrator 路由至 parseAgent Chain
- **THEN** 返回结构化 `{ amount, categoryName, type, note, transactionDate }`

#### Scenario: 学习规则优先

- **WHEN** 用户文本命中 `ai_learning_rules` 且规则启用
- **THEN** parseAgent 链路 SHALL 在调用 LLM 前返回规则匹配结果
- **AND** 结果 SHALL 经 `resolveToLeafCategory` 尽量解析为二级叶子

### Requirement: parseAgent 叶子类目优先与匹配优先级

parseAgent（及 `create_transaction`）SHALL 通过 `categoryMatcher` 将文本分类到**最具体的二级叶子类目**。匹配 SHALL 遵循固定优先级：**二级叶子（关键词 / 时段推断 / 文本包含）> 一级分组缩小范围后再匹配子叶 > 系统默认叶子兜底**；当一级分组存在子叶时，MUST NOT 将 `category_id` 指向一级分组行。全部分组（餐饮、交通、购物、居住、娱乐、医疗、人情、收入）SHALL 在配置中具备叶子关键词；支持时段推断的叶子 SHALL 配置 `timeWindows`。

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

#### Scenario: 无任何命中时叶子兜底

- **WHEN** 支出文本无法匹配任何关键词/时段/LLM 子叶
- **THEN** 系统 SHALL 使用配置的默认支出叶子（如「日用品」）
- **AND** MUST NOT 使用一级分组 ID

#### Scenario: 用户自定义仅一级类目

- **WHEN** 用户自定义类目无 `parent_id` 子节点
- **THEN** 系统 MAY 使用该一级类目 ID 落库

## ADDED Requirements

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
