# ai-rag-retrieval

## Purpose

定义 Chroma 向量库 Collection 索引、检索、增量更新、类目语义索引与故障降级要求。

## Requirements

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

### Requirement: Chroma 健康诊断

系统 SHALL 提供可脚本化执行的 Chroma/RAG 就绪诊断，检查 `CHROMA_URL` heartbeat 与 `ZHIPU_API_KEY` Embedding 能力，并输出人类可读修复建议（如启动 chromadb 容器、拉取镜像、补全 env）。`isChromaAvailable()` SHALL 使用与 `env.chromaUrl` 相同的 URL 解析逻辑（含默认值 `http://localhost:8000`），不得因 `backend/.env` 未显式写入 `CHROMA_URL` 而跳过 heartbeat。

#### Scenario: 本地 Chroma 未启动

- **WHEN** 开发者运行 Chroma 健康检查脚本且 8000 端口无服务
- **THEN** 输出 SHALL 含 `chromaHeartbeat: false` 及启动 chromadb 的说明

#### Scenario: 镜像未拉取

- **WHEN** 开发者运行健康检查且 chromadb 容器不存在、本地无 chromadb 镜像
- **THEN** 输出 notes SHALL 建议执行 `npm run chroma:pull` 后 `npm run chroma:up`

#### Scenario: RAG 完全就绪

- **WHEN** Chroma heartbeat 成功且 ZHIPU_API_KEY 已配置
- **THEN** 输出 SHALL 含 `ragFullyOperational: true`

### Requirement: ragAvailable 开启条件

系统 SHALL 在每次 chatAgent 请求开始时通过 `isChromaAvailable()` 判定 RAG 是否可用，并将结果作为 `ragAvailable` 返回给客户端。判定逻辑：使用 `env.chromaUrl`（默认 `http://localhost:8000`）发起 heartbeat；失败则为不可用（结果可缓存）。`ragAvailable: true` 时 chatAgent SHALL 挂载 RAG Retriever Tools；为 `false` 时 SHALL 跳过 RAG 且 Prompt 中注明语义检索不可用。

#### Scenario: Chroma 服务不可达

- **WHEN** `env.chromaUrl` 指向的地址 heartbeat 失败
- **THEN** `isChromaAvailable()` SHALL 返回 false 并记录 warn 日志
- **AND** chatAgent SHALL 继续运行且仅使用 SQL Tools

#### Scenario: 未显式配置 CHROMA_URL 但本地容器运行

- **WHEN** `backend/.env` 无 `CHROMA_URL` 行且本地 chromadb 容器在 8000 端口正常
- **THEN** `isChromaAvailable()` SHALL 使用默认 URL 并成功返回 true

#### Scenario: RAG 与 SQL 查账分工

- **WHEN** 用户问「本月花了多少」（精确聚合）
- **THEN** 系统 SHALL 使用 SQL Tool 回答，无论 `ragAvailable` 是否为 true

#### Scenario: 语义回忆需 RAG

- **WHEN** 用户问「上次去三亚的相关消费」且 `ragAvailable` 为 true
- **THEN** chatAgent SHALL 可使用 RAG Retriever Tool 检索后再经 SQL 验证金额
