## ADDED Requirements

### Requirement: RAG 三 Collection 索引与检索

系统 SHALL 维护三个 Chroma Collection：`user_transactions`（用户交易）、`financial_knowledge`（静态知识库）、`user_reports`（报告摘要）。索引 Pipeline SHALL 使用 Document Loader、Text Splitter、Embedding、VectorStore。检索 MUST 按 `userId` metadata 过滤。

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

### Requirement: RAG 故障降级

当 Chroma 或 Embedding 服务不可用时，系统 SHALL 跳过 RAG 并仅使用 SQL Tools，且在回复中注明语义检索暂不可用。

#### Scenario: Chroma 不可用

- **WHEN** Vector Store 连接失败
- **THEN** chatAgent SHALL 继续响应且不因 RAG 失败而返回 500

### Requirement: 手动 reindex 接口

系统 SHALL 提供 `POST /api/ai/reindex` 供当前用户手动触发交易向量 reindex（调试与修复用）。

#### Scenario: 用户触发 reindex

- **WHEN** 认证用户调用 `POST /api/ai/reindex`
- **THEN** 系统 SHALL 重建该用户 `user_transactions` Collection 文档
