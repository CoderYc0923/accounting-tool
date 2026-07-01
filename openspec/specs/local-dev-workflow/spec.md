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

#### Scenario: 默认 compose 仅含 db

- **WHEN** 开发者在根目录执行 `docker compose config`
- **THEN** 本地默认配置仅包含 `db` 服务
- **AND** 不包含未就绪的 frontend build 目标
