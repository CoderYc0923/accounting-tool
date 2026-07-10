## ADDED Requirements

### Requirement: ragAvailable 开启条件

系统 SHALL 在每次 chatAgent 请求开始时通过 `isChromaAvailable()` 判定 RAG 是否可用，并将结果作为 `ragAvailable` 返回给客户端。判定逻辑：若 `CHROMA_URL` 未设置则为不可用；否则对 Chroma 执行 heartbeat，成功则为可用（结果可缓存）。`ragAvailable: true` 时 chatAgent SHALL 挂载 RAG Retriever Tools；为 `false` 时 SHALL 跳过 RAG 且 Prompt 中注明「语义检索不可用，请仅用 SQL 工具」。

#### Scenario: 未配置 CHROMA_URL

- **WHEN** 环境变量 `CHROMA_URL` 为空
- **THEN** `isChromaAvailable()` SHALL 返回 false
- **AND** `ragAvailable` SHALL 为 false

#### Scenario: Chroma 服务不可达

- **WHEN** `CHROMA_URL` 已设置但 heartbeat 失败
- **THEN** `isChromaAvailable()` SHALL 返回 false 并记录 warn 日志
- **AND** chatAgent SHALL 继续运行且仅使用 SQL Tools

#### Scenario: RAG 与 SQL 查账分工

- **WHEN** 用户问「本月花了多少」（精确聚合）
- **THEN** 系统 SHALL 使用 SQL Tool 回答，无论 `ragAvailable` 是否为 true

#### Scenario: 语义回忆需 RAG

- **WHEN** 用户问「上次去三亚的相关消费」且 `ragAvailable` 为 true
- **THEN** chatAgent SHALL 可使用 RAG Retriever Tool 检索后再经 SQL 验证金额
