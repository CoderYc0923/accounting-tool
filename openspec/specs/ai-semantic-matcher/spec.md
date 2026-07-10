# ai-semantic-matcher

## Purpose

定义级联语义匹配服务（SemanticMatcher）：L1 规则 → L2 Embedding 相似度 → L3 LLM 三级瀑布，含类目/意图向量索引、阈值配置、语义学习闭环与故障降级。

## Requirements

### Requirement: 级联语义匹配三级瀑布

系统 SHALL 在 `backend/src/ai/semantic/` 实现 `SemanticMatcher`，按 L1 规则 → L2 Embedding 相似度 → L3 LLM 三级瀑布处理语义不确定的意图与类目。L1 高置信命中时 MUST NOT 调用 Embedding API。L2 仅 SHALL 对 L1 标记为不确定的消息执行 `embedQuery` 一次，并在 Chroma 中做 cosine 检索。

#### Scenario: L1 命中跳过 Embedding

- **WHEN** 用户输入「奶茶18」且 categoryMatcher 命中 `leaf_keyword`
- **THEN** SemanticMatcher MUST NOT 调用 Embedding API
- **AND** 结果 SHALL 与现有关键词匹配一致

#### Scenario: L1 失败触发 L2

- **WHEN** 用户输入「今天吃肯德基花了100」且 categoryMatcher 返回 `default_leaf`
- **THEN** SemanticMatcher SHALL 调用 `embedQuery` 一次
- **AND** SHALL 在 `category_semantics` Collection 检索 top 匹配

#### Scenario: L2 低置信降级 L3

- **WHEN** L2 最高相似度低于配置阈值或 top-1/top-2 分差不足
- **THEN** SemanticMatcher SHALL 返回 null
- **AND** parseAgent SHALL 继续现有 LLM 结构化解析（L3）

### Requirement: 类目语义向量离线索引

系统 SHALL 维护 Chroma Collection `category_semantics`，将系统叶子类目关键词、可选 `semanticExemplars` 范例句及用户学习规则短语索引为向量。索引 SHALL 在部署脚本或 `npm run semantic:index` 时批量执行；运行时 MUST NOT 对类目侧文本重复调用 Embedding API。

#### Scenario: 系统类目全量索引

- **WHEN** 开发者运行类目语义索引脚本
- **THEN** 每个 `LEAF_CATEGORY_MATCH` 关键词 SHALL 写入 `category_semantics` 一条文档
- **AND** metadata SHALL 含 `categoryName`、`categoryId`（若可解析）、`source: keyword`

#### Scenario: 品牌餐饮范例命中

- **WHEN** `category_semantics` 已索引「肯德基」范例且用户输入「麦当劳35」
- **THEN** L2 SHALL 返回餐饮叶子类目（如「晚餐」）且 `matchSource` 为 `semantic_embedding`
- **AND** 相似度 SHALL ≥ 配置阈值

#### Scenario: 用户学习规则向量同步

- **WHEN** 用户新增启用状态的 `ai_learning_rules` 且关键词为「瑞幸」
- **THEN** 系统 SHALL upsert 对应 `category_semantics` 文档（含 `userId` metadata）

### Requirement: 意图边界语义分类（P2）

系统 SHALL 可选维护 `intent_exemplars` Collection，用于 L1 无法区分的记账 vs 查账边界句。IntentRouter 在 L1 返回 general 或 record/query 边界标记时 MAY 调用 `SemanticMatcher.matchIntent`。

#### Scenario: 查账边界句语义纠正

- **WHEN** 用户输入「吃饭花了多少」且 L1 规则无法确定 intent
- **THEN** L2 intent 分类 SHALL 倾向 `spending_query`
- **AND** Router SHALL 输出 `spending_query` 且 confidence ≥ medium

#### Scenario: 记账边界句语义纠正

- **WHEN** 用户输入「吃饭花了50」且 L1 为 medium record
- **THEN** L2 SHALL 倾向 `record` 或保持 record
- **AND** MUST NOT 输出 `spending_query`

### Requirement: SemanticMatcher 故障降级

当 `ZHIPU_API_KEY` 未配置、Chroma 不可用或 Embedding API 失败时，SemanticMatcher SHALL 返回 null 并记录 warn 日志，MUST NOT 导致 chat/parse 请求 500。系统行为 SHALL 降级为现有 L1 + L3 路径。

#### Scenario: 无 Embedding Key

- **WHEN** `ZHIPU_API_KEY` 未设置且 categoryMatcher 返回 `default_leaf`
- **THEN** SemanticMatcher SHALL 跳过 L2
- **AND** parseAgent MAY 继续 LLM 或规则兜底

#### Scenario: Chroma 不可用

- **WHEN** `isChromaAvailable()` 为 false
- **THEN** SemanticMatcher SHALL NOT 调用 embedQuery
- **AND** Kernel 记账流程 SHALL 仍可完成（preview 或 LLM 路径）

### Requirement: 语义匹配可配置阈值

系统 SHALL 支持通过环境变量配置语义相似度阈值（如 `AI_SEMANTIC_THRESHOLD`，默认 `0.72`）及 top-1/top-2 最小分差（如 `AI_SEMANTIC_AMBIGUITY_MARGIN`，默认 `0.05`）。阈值 SHALL 在 `backend/src/ai/semantic/thresholds.ts` 集中读取。

#### Scenario: 阈值环境变量覆盖

- **WHEN** `AI_SEMANTIC_THRESHOLD=0.80` 且 L2 最高分为 0.75
- **THEN** SemanticMatcher SHALL 视为低置信并返回 null

### Requirement: 语义学习闭环（P2.5）

系统 SHALL 在用户记账**成功落库**后，异步将可复用短语学习至 `category_semantics`（`source: learned_phrase`，含 `userId`）并双写 `ai_learning_rules`，以便后续同类表述经 L2 或 L1 命中、减少 L3 调用。学习 MUST 在落库响应返回后异步执行，MUST NOT 阻塞记账 API。系统 MUST NOT 将整句用户原文（含金额、日期、记账动词）无差别索引为分类向量。

#### Scenario: L3 落库后学习短语

- **WHEN** 用户首次输入「沙县小吃25」经 L3 解析为「午餐」且 Gate executed 落库成功
- **THEN** 系统 SHALL 异步提取短语「沙县小吃」并 upsert 至 `category_semantics`
- **AND** SHALL 双写 `ai_learning_rules`（keyword=「沙县小吃」，categoryId=午餐）

#### Scenario: 学习后 L2 命中跳过 L3

- **WHEN** 用户此前已学习「沙县小吃」且再次输入「沙县25」
- **THEN** L2 SHALL 命中用户语义向量并返回「午餐」
- **AND** parseAgent MUST NOT 调用 LLM

#### Scenario: Preview 确认触发学习

- **WHEN** 用户对 Preview「汉堡王40→晚餐」发送确认且 ConfirmExecutor 落库成功
- **THEN** 系统 SHALL 异步学习短语「汉堡王」至晚餐类目
- **AND** 学习优先级 SHALL 高于普通 L3 自动学习

#### Scenario: L2 已命中不重复学习

- **WHEN** 记账经 L2 `semantic_embedding` 命中且直接落库
- **THEN** 系统 MUST NOT 再次写入相同短语的学习向量

#### Scenario: 未落库不学习

- **WHEN** 解析结果为 preview 且用户未确认，或 slot_fill 缺金额未落库
- **THEN** 系统 MUST NOT 向 `category_semantics` 写入学习向量

#### Scenario: 短语提取剥离噪声

- **WHEN** 落库原文为「今天吃肯德基花了100」且触发学习
- **THEN** `phraseExtractor` SHALL 提取「肯德基」而非整句
- **AND** MUST NOT 索引「花了」「今天」等停用片段

#### Scenario: 学习日限流

- **WHEN** 用户当日已学习向量数达到 `AI_SEMANTIC_LEARN_DAILY_MAX`（默认 20）
- **THEN** 系统 SHALL 跳过新的语义学习但仍 MAY 写入 `ai_learning_rules`（若尚未存在）
- **AND** SHALL 记录 info 日志

#### Scenario: Embedding 不可用时的学习降级

- **WHEN** 落库成功触发学习但 Chroma 或 Embedding 不可用
- **THEN** 系统 SHALL 仍 MAY 写入 `ai_learning_rules`（L1 子串路径）
- **AND** MUST NOT 导致落库请求失败
