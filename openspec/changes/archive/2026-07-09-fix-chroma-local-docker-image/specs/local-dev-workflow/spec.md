## ADDED Requirements

### Requirement: Chroma 镜像显式拉取脚本

系统 SHALL 在根 `package.json` 提供 `chroma:pull`，执行 `docker compose pull chromadb` 拉取 `chromadb/chroma:0.6.3`。README SHALL 说明：在首次成功 pull 之前，`docker images` 不会出现 chromadb 镜像，属正常现象。

#### Scenario: 首次拉取镜像

- **WHEN** 开发者执行 `npm run chroma:pull`
- **THEN** Docker SHALL 拉取 compose 中定义的 `chromadb/chroma:0.6.3` 镜像
- **AND** 拉取成功后 `docker images` SHALL 显示该镜像

#### Scenario: chroma:up 自动补拉缺失镜像

- **WHEN** 开发者执行 `npm run chroma:up` 且本地无 chromadb 镜像
- **THEN** compose SHALL 使用 `--pull missing`（或等价行为）尝试拉取后再启动容器

### Requirement: Chroma 本地排障文档

README 与 ARCHITECTURE SHALL 包含 Chroma 本地验证步骤：检查镜像 → 检查容器 `accounting-tool-chromadb` → `curl`/`npm run chroma:check` heartbeat。SHALL 说明国内 registry 超时时的处理（手动 `docker pull`、检查 Docker Desktop 镜像源配置）。

#### Scenario: 按文档完成首次 Chroma 就绪

- **WHEN** 开发者按 README Chroma 小节依次执行 pull、up、check
- **THEN** `npm run chroma:check` SHALL 报告 `chromaHeartbeat: true`（ZHIPU_API_KEY 已配置时 `ragFullyOperational: true`）

## MODIFIED Requirements

### Requirement: 混合本地开发与 Chroma

本地开发 SHALL 采用混合模式：MySQL 在 Docker（`docker compose up -d db`），前后端在宿主机 `npm run dev`。项目 SHALL 在 `docker-compose.yml` 中提供 **chromadb** 服务（端口 8000），供 RAG 本地验证；Chroma 与 MySQL 均可独立启停。项目 SHALL 提供 `backend` 下 Chroma 健康检查脚本（如 `npm run chroma:check`），输出 heartbeat 与 Embedding 就绪状态。项目 SHALL 提供 `chroma:pull` 用于首次拉取镜像。

#### Scenario: 启动本地 Chroma

- **WHEN** 开发者执行 `docker compose up -d chromadb`（或 `npm run chroma:up`）
- **THEN** `CHROMA_URL` 默认 `http://localhost:8000` SHALL 可达（即使 `backend/.env` 未显式配置该变量）
- **AND** `npm run chroma:check` SHALL 报告 `chromaHeartbeat: true`（在 ZHIPU_API_KEY 已配置时 `ragFullyOperational: true`）

#### Scenario: dev:backend 自动启动 Chroma

- **WHEN** 开发者执行根目录 `npm run dev:backend` 或 `npm run dev`
- **THEN** npm SHALL 先运行 `predev:backend`（等价于 `chroma:up`）
- **AND** 随后启动 backend 热重载

#### Scenario: 未启动 chromadb 时降级

- **WHEN** 开发者未启动 chromadb 且直接在 `backend/` 执行 `npm run dev`
- **THEN** 应用 SHALL 正常启动
- **AND** AI 对话 SHALL 降级为仅 SQL Tools（`ragAvailable: false`）
