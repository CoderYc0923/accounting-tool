## MODIFIED Requirements

### Requirement: 混合本地开发工作流

本地开发 SHALL 采用混合模式：MySQL 在 Docker（`docker compose up -d db`），前后端在宿主机 `npm run dev`。项目 SHALL 在 `docker-compose.yml` 中提供 **chromadb** 服务（端口 8000），供 RAG 本地验证；Chroma 与 MySQL 均可独立启停。项目 SHALL 提供 `backend` 下 Chroma 健康检查脚本（如 `npm run chroma:check`），输出 heartbeat 与 Embedding 就绪状态。

#### Scenario: 启动本地 Chroma

- **WHEN** 开发者执行 `docker compose up -d chromadb`
- **THEN** `CHROMA_URL=http://localhost:8000` SHALL 可达
- **AND** `npm run chroma:check` SHALL 报告 `chromaHeartbeat: true`（在 ZHIPU_API_KEY 已配置时 `ragFullyOperational: true`）

#### Scenario: dev:backend 自动启动 Chroma

- **WHEN** 开发者执行根目录 `npm run dev:backend` 或 `npm run dev`
- **THEN** npm SHALL 先运行 `predev:backend`（等价于 `chroma:up`）
- **AND** 随后启动 backend 热重载

#### Scenario: 仅数据库开发

- **WHEN** 开发者未启动 chromadb
- **THEN** 应用 SHALL 正常启动
- **AND** AI 对话 SHALL 降级为仅 SQL Tools（`ragAvailable: false`）
