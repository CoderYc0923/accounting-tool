## Context

当前状态：

- `docker-compose.yml` 含 db + backend + frontend，但 frontend 无 Dockerfile，backend 服务面向容器网络（`DB_HOST=db`），与宿主机 `backend/.env`（`localhost:3307`）双轨并存，易混淆
- 根 `.env` 仅有 `MYSQL_ROOT_PASSWORD`、`MYSQL_DATABASE`，供 compose 的 db 使用
- `backend/.env` 含完整应用配置；`README` 仍写 `mysql < schema.sql` 手动建库
- 用户决策：**本地混合开发**，测试/生产 Docker 部署另起变更

## Goals / Non-Goals

**Goals:**

- 一条清晰、可复制的本地开发路径：`docker compose up -d db` → `npm run dev`（backend + frontend）
- DB 由 Docker 提供，端口 3307，数据持久化；应用在宿主机热重载
- 环境变量文档化，密码在根 `.env` 与 `backend/.env` 间一致

**Non-Goals:**

- 不在本变更实现测试/生产多阶段 Dockerfile 与全栈 compose 部署
- 不引入 devcontainer 或全量源码 volume 挂载
- 不修改业务 API 或数据库表结构

## Decisions

### 1. docker-compose 只保留 db（本地默认）

```yaml
# docker-compose.yml — 本地开发
services:
  db: ...
# backend / frontend 移除，避免 docker compose up 误构建失败
```

后续测试部署使用独立 `docker-compose.test.yml`（另开 change）。

### 2. 环境变量分层

| 文件 | 用途 |
|------|------|
| 根 `.env` | `MYSQL_ROOT_PASSWORD`、`MYSQL_DATABASE` → compose db |
| `backend/.env` | `DB_HOST=localhost`、`DB_PORT=3307`、`DB_PASSWORD` 与根密码一致、`DATABASE_URL`、`JWT_SECRET`、`RSA_PRIVATE_KEY_PATH` |
| `backend/.env.example` | 模板，注明与根 `.env` 密码对齐 |

`DB_PASSWORD` 在 backend 应等于 `MYSQL_ROOT_PASSWORD`。

### 3. 根 package.json 便捷脚本

```json
{
  "db:up": "docker compose up -d db",
  "db:down": "docker compose down",
  "db:logs": "docker compose logs -f db",
  "dev": "concurrently \"npm run dev:backend\" \"npm run dev:frontend\""
}
```

可选 devDependency：`concurrently`（或文档中分两个终端启动，若不想加依赖则 README 写双终端即可）。

### 4. 数据库初始化

优先依赖现有 `./init` 挂载到 `docker-entrypoint-initdb.d`；README 说明首次 `db:up` 会自动建库。若 init 目录仅有 backup 而无 schema，需确保 `init/` 下有可执行初始化 SQL 或文档指向 `database/schema.sql` 的导入方式。

### 5. Node 版本

文档与 `backend/package.json` engines 对齐：**Node >= 20.19**（Prisma 7 要求），推荐 `nvm use 22`。

## 本地开发流程（目标）

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│ docker db   │◀────│ backend :3000    │◀────│ frontend :5173  │
│ :3307       │     │ npm run dev      │     │ npm run dev     │
└─────────────┘     │ tsx watch        │     │ Vite HMR        │
                    └──────────────────┘     └─────────────────┘
                           ▲                        │
                           └──── /api proxy ─────────┘
```

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 根与 backend 密码不一致导致连不上 DB | `.env.example` 明确说明；README 检查清单 |
| 已有 volume 中旧数据与 init 脚本冲突 | 文档说明 `docker volume rm` 重置方式 |
| Windows 上 Docker 未启动 | README 前置条件 |

## Open Questions

- `init/` 目录是否已包含完整 schema；实现时检查并补 `01-schema.sql` 软链或复制说明
- 是否在根目录添加 `concurrently` 依赖（实现阶段决定，默认可加以提升 DX）
