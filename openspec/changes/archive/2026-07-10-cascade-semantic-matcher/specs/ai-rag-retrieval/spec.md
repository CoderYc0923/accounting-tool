## MODIFIED Requirements

### Requirement: RAG 三 Collection 索引与检索

系统 SHALL 维护 Chroma Collection：`user_transactions`（用户交易）、`financial_knowledge`（静态知识库）、`user_reports`（报告摘要），以及用于 Kernel 语义匹配的 `category_semantics`（类目语义，含系统关键词与用户学习规则）与可选 `intent_exemplars`（意图边界范例）。索引 Pipeline SHALL 使用 Document Loader、Text Splitter、Embedding、VectorStore。`user_transactions` 与 `user_reports` 检索 MUST 按 `userId` metadata 过滤；`category_semantics` 检索 SHALL 合并系统文档（无 userId）与当前用户文档。

#### Scenario: 语义查账

- **WHEN** 用户问「上次去三亚的相关消费」
- **THEN** chatAgent SHALL 通过 RAG Retriever Tool 检索该用户交易文档
- **THEN** 涉及金额时 SHALL 再经 SQL Tool 汇总验证

#### Scenario: 交易 CRUD 增量索引

- **WHEN** 用户创建或更新一笔交易
- **THEN** 系统 SHALL 增量更新 `user_transactions` Collection 中对应文档

#### Scenario: 知识库问答

- **WHEN** 用户问「怎么制定家庭预算」
- **THEN** chatAgent SHALL 从 `financial_knowledge` Collection 检索相关内容并生成回答

#### Scenario: 类目语义索引供 Kernel 使用

- **WHEN** 开发者运行类目语义索引脚本
- **THEN** 系统 SHALL 向 `category_semantics` 写入系统叶子关键词向量
- **AND** SemanticMatcher SHALL 可检索该 Collection 用于记账类目匹配

## ADDED Requirements

### Requirement: 类目语义索引脚本

系统 SHALL 提供 `npm run semantic:index`（实现于 `backend/src/scripts/indexCategorySemantics.ts`），用于全量重建 `category_semantics`（及可选 `intent_exemplars`）。脚本 SHALL 在 Chroma 或 Embedding 不可用时以非零退出码或明确 JSON 报告失败原因。

#### Scenario: 全量重建类目语义

- **WHEN** 开发者执行 `npm run semantic:index` 且 Chroma 与 ZHIPU_API_KEY 就绪
- **THEN** `category_semantics` SHALL 包含所有系统叶子关键词条目
- **AND** 输出 SHALL 报告写入文档数量

### Requirement: Chroma 健康诊断扩展

Chroma 健康诊断 SHALL 除现有 `ragFullyOperational` 外，报告 `categorySemanticsCount`（或 `categorySemanticsReady: boolean`），指示 `category_semantics` 是否已索引且可用于 SemanticMatcher。

#### Scenario: 类目语义未索引

- **WHEN** Chroma 可用但 `category_semantics` 为空
- **THEN** 健康检查 notes SHALL 建议运行 `npm run semantic:index`
- **AND** `categorySemanticsReady` SHALL 为 false
