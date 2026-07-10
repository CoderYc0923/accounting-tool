# local-dev-workflow

## Purpose

定义混合本地开发模式：Docker 仅提供 MySQL，backend 与 frontend 在宿主机热重载运行。

## Requirements

### Requirement: 本地数据库由 Docker Compose 提供

系统 SHALL 支持通过根目录 `docker compose up -d db` 单独启动 MySQL，映射宿主机端口 3307，数据持久化。

#### Scenario: 启动数据库

- **WHEN** 开发者在项目根目录执行 `docker compose up -d db`（或 `npm run db:up`）
- **THEN** MySQL 容器运行且宿主机可通过 `localhost:3307` 连接
- **AND** 数据库名与根 `.env` 中 `MYSQL_DATABASE` 一致（默认 `accounting_tool`）

#### Scenario: 停止数据库

- **WHEN** 开发者执行 `docker compose down`（或 `npm run db:down`）
- **THEN** 数据库容器停止
- **AND** 命名 volume 保留数据（除非显式删除 volume）

### Requirement: 应用在宿主机热重载运行

系统 SHALL 在混合模式下于宿主机运行 backend 与 frontend 开发服务器，不依赖 compose 中的 backend/frontend 服务。

#### Scenario: 启动后端开发服务

- **WHEN** 开发者在 `backend/` 配置好 `.env` 后执行 `npm run dev`
- **THEN** API 监听 `http://localhost:3000`
- **AND** 使用 `tsx watch` 实现源码变更自动重启

#### Scenario: 启动前端开发服务

- **WHEN** 开发者在 `frontend/` 执行 `npm run dev`
- **THEN** 前端监听 `http://localhost:5173`
- **AND** `/api` 请求代理到 `http://localhost:3000`

### Requirement: 环境变量配置可复现

系统 SHALL 提供根目录与 `backend/` 的环境变量示例，使新开发者能一次配对数据库连接。

#### Scenario: 新开发者按文档配置

- **WHEN** 开发者复制 `.env.example` → `.env` 及 `backend/.env.example` → `backend/.env`
- **AND** 将 `backend/.env` 中 `DB_PASSWORD` 设为与根 `.env` 中 `MYSQL_ROOT_PASSWORD` 相同
- **THEN** backend 可成功连接 Docker MySQL
- **AND** `DATABASE_URL` 使用端口 3307

#### Scenario: RSA 密钥就绪

- **WHEN** 开发者执行 `npm run auth:generate-keys` 并配置 `RSA_PRIVATE_KEY_PATH`
- **THEN** 登录/注册接口可正常提供公钥并处理加密密码

### Requirement: 文档描述混合开发主路径

README SHALL 将混合模式作为「快速开始」主流程，且不再将手动 `mysql < schema.sql` 作为唯一建库方式（Docker init 或文档二选一说明清楚）。

#### Scenario: 按 README 完成首次启动

- **WHEN** 开发者按 README 混合流程：起 DB → 配置 env → 装依赖 → 起 backend/frontend
- **THEN** 可访问 `http://localhost:5173` 并完成注册登录

### Requirement: Compose 不误引导全栈 Docker 本地开发

根目录 `docker compose up`（无 profile）SHALL NOT 因缺少 frontend Dockerfile 或错误 backend 配置而失败。

#### Scenario: 默认 compose 含 db 与可选 chromadb

- **WHEN** 开发者在根目录执行 `docker compose config`
- **THEN** 本地配置 SHALL 包含 `db` 服务
- **AND** SHALL 包含 `chromadb` 服务（端口 8000，供 RAG 本地验证）
- **AND** 不包含未就绪的 frontend build 目标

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
