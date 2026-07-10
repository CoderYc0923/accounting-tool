## MODIFIED Requirements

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
