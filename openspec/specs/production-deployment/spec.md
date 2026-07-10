# production-deployment

## ADDED Requirements

### Requirement: 生产 Docker Compose 编排

项目 SHALL 提供 `docker-compose.prod.yml`，包含 Nginx、Backend、Frontend（静态构建产物）、MySQL 四个服务，适用于阿里云轻量服务器单节点部署。

#### Scenario: 一键启动生产栈

- **WHEN** 运维人员配置 `.env.production` 后执行 `docker compose -f docker-compose.prod.yml up -d`
- **THEN** 全部服务正常启动
- **AND** 可通过配置的域名访问前端页面

#### Scenario: 本地混合开发不受影响

- **WHEN** 开发者使用现有 `docker compose up -d db` + 宿主机 `npm run dev`
- **THEN** 本地开发流程与变更前一致
- **AND** `docker-compose.prod.yml` 不替代现有 `docker-compose.yml`

### Requirement: Nginx HTTPS 终结

生产环境 SHALL 通过 Nginx 提供 HTTPS（443 端口），使用 Let's Encrypt 证书，HTTP（80 端口）自动重定向至 HTTPS。

#### Scenario: HTTP 重定向

- **WHEN** 客户端访问 `http://yourdomain.com`
- **THEN** 返回 301 重定向至 `https://yourdomain.com`

#### Scenario: HTTPS 正常服务

- **WHEN** 客户端访问 `https://yourdomain.com`
- **THEN** 返回前端静态页面，TLS 证书有效
- **AND** 响应头包含 HSTS

### Requirement: Let's Encrypt 证书自动续期

项目 SHALL 提供 Certbot 初始化脚本与续期说明，支持 Let's Encrypt 证书自动申请与续期。

#### Scenario: 首次证书申请

- **WHEN** 运维人员执行 `deploy/certbot/init-letsencrypt.sh` 并传入域名与邮箱
- **THEN** 成功获取 Let's Encrypt 证书
- **AND** Nginx 加载证书并提供 HTTPS 服务

#### Scenario: 证书续期

- **WHEN** Certbot 定时任务触发续期
- **THEN** 新证书自动替换旧证书
- **AND** Nginx 重新加载配置

### Requirement: Nginx 反向代理与静态资源

Nginx SHALL 将 `/api/*` 请求反代至 backend 容器，其余路径托管 frontend 构建产物。

#### Scenario: API 反代

- **WHEN** 客户端请求 `https://yourdomain.com/api/health`
- **THEN** Nginx 转发至 backend:3000 并返回 JSON 响应

#### Scenario: 前端 SPA 路由

- **WHEN** 客户端请求 `https://yourdomain.com/budget`
- **THEN** Nginx 返回 `index.html`（SPA fallback）
- **AND** 静态 JS/CSS 从 `/assets/` 路径加载

### Requirement: 生产环境变量模板

项目 SHALL 提供 `.env.production.example`，列出全部生产必填环境变量及说明。

#### Scenario: 环境变量清单完整

- **WHEN** 运维人员查看 `.env.production.example`
- **THEN** 包含 `JWT_SECRET`、`CORS_ORIGIN`、`DATABASE_URL`、`DOMAIN`、`CERTBOT_EMAIL` 等变量
- **AND** 每个变量有中文注释说明用途

### Requirement: MySQL 2G 内存调优

生产 MySQL 容器 SHALL 配置适配 2G 服务器的内存参数。

#### Scenario: Buffer pool 限制

- **WHEN** 查看 `docker-compose.prod.yml` 中 MySQL 配置
- **THEN** `innodb_buffer_pool_size` 设置为 256M
- **AND** `max_connections` 设置为 50

### Requirement: Docker 容器内存限制

生产 compose SHALL 为各容器设置 `mem_limit`，防止单容器耗尽宿主机内存。

#### Scenario: 容器内存上限

- **WHEN** 查看 `docker-compose.prod.yml`
- **THEN** MySQL `mem_limit` 为 768M
- **AND** Backend `mem_limit` 为 384M

### Requirement: 部署 Checklist 文档

README SHALL 包含「生产部署」章节，提供逐步部署 checklist。

#### Scenario: 部署步骤可执行

- **WHEN** 运维人员阅读 README 生产部署章节
- **THEN** 可找到 DNS 配置、环境变量、Docker 启动、Certbot 初始化、健康检查验证步骤
- **AND** 包含部署后安全自检项（HTTPS 有效、debug 路由不可用、限流生效）

### Requirement: 健康检查端点

Backend 容器 SHALL 提供 `GET /api/health` 端点，Docker healthcheck 使用该端点判断服务状态。

#### Scenario: 健康检查通过

- **WHEN** Backend 服务正常运行
- **THEN** `GET /api/health` 返回 200 及 `{ status: 'ok' }`
- **AND** Docker healthcheck 状态为 healthy

### Requirement: Chroma 向量库生产编排

生产 Docker Compose SHALL 包含 **chromadb** 服务，持久化 volume，backend 通过 `CHROMA_URL` 连接。`.env.production.example` SHALL 包含 `CHROMA_URL` 与 `AI_KEY_ENCRYPTION_SECRET`。

#### Scenario: Chroma 随生产栈启动

- **WHEN** 运维执行 `docker compose -f docker-compose.prod.yml up -d`
- **THEN** chromadb 容器正常启动
- **AND** backend 健康检查可连接 Chroma

#### Scenario: 本地开发 Chroma 可选

- **WHEN** 开发者本地未启动 Chroma
- **THEN** backend SHALL 降级为 SQL-only（RAG 跳过）且本地 dev 仍可启动
