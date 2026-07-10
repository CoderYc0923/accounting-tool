## ADDED Requirements

### Requirement: Chroma 向量库生产编排

生产 Docker Compose SHALL 包含 **chromadb** 服务，持久化 volume，backend 通过 `CHROMA_URL` 连接。`.env.production.example` SHALL 包含 `CHROMA_URL` 与 `AI_KEY_ENCRYPTION_SECRET`。

#### Scenario: Chroma 随生产栈启动

- **WHEN** 运维执行 `docker compose -f docker-compose.prod.yml up -d`
- **THEN** chromadb 容器正常启动
- **AND** backend 健康检查可连接 Chroma

#### Scenario: 本地开发 Chroma 可选

- **WHEN** 开发者本地未启动 Chroma
- **THEN** backend SHALL 降级为 SQL-only（RAG 跳过）且本地 dev 仍可启动
