# AI智能记账

轻量化移动端 H5 记账应用，主打 AI 全自动智能记账、家庭多人联动、消费风控预警与数据可视化。

## 环境要求

- **Docker Desktop**（用于本地 MySQL）
- **Node.js >= 20.19**（推荐 22 LTS，Prisma 7 要求）
- **npm** 9+

本地开发采用 **混合模式**：数据库在 Docker 中运行，前后端在宿主机热重载开发。

## 需求归档

团队内部已交付需求的中文摘要与索引见 **[docs/requirements/INDEX.md](docs/requirements/INDEX.md)**。每次 OpenSpec 变更归档后按 [PROCESS.md](docs/requirements/PROCESS.md) 更新。

## 开发者架构总览

全栈业务流程、前后端分层、数据库与 AI/RAG 设计见 **[ARCHITECTURE.md](ARCHITECTURE.md)**（推荐新成员先读此文档）。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Vue 3 + Vite + TypeScript + TailwindCSS + Vant 4 + Pinia + Chart.js |
| 后端 | Node.js + Express + TypeScript |
| 数据库 | MySQL 8.x |

## 数据库与表结构

库名 `accounting_tool`，共 8 张业务表（用户、类目、账单、预算、家庭等）。详细字段说明、ER 图与设计约定见 **[database/SCHEMA.md](database/SCHEMA.md)**。

- **DDL 初始化：** [`database/schema.sql`](database/schema.sql) — Docker 首次建库
- **运行时 ORM：** [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma) — 应用读写（**须与 schema.sql 保持同步**，含 `@@index`）
- **已有库升级：** [`database/migrations/`](database/migrations/) — 手动执行 migration SQL

## 功能概览

- **账号体系**：账号密码注册/登录，个人资料与主题设置
- **AI 智能记账**：文本输入「奶茶18元」自动识别金额、类目；支持本地规则 + 智谱 GLM-4-Flash
- **自定义类目 & AI 学习**：手动修正分类后自动记录关键词规则
- **月度预算 & 风险预警**：总预算/类目预算，三级预警（正常/预警/高危）
- **数据报表**：饼图、柱状图、折线图、TOP10 高消费
- **AI 消费报告**：不合理消费识别、省钱建议
- **家庭群组**：邀请码加入，2-10 人，成员消费统计
- **辅助功能**：账单搜索、隐私锁、数据备份、深浅色模式

## 快速开始（混合本地开发）

### 1. 配置环境变量

```bash
# 项目根目录 — 供 Docker MySQL 使用
cp .env.example .env
# 编辑 .env，设置 MYSQL_ROOT_PASSWORD

# 后端 — 应用连接配置
cd backend
cp .env.example .env
# DB_PASSWORD 必须与根目录 .env 的 MYSQL_ROOT_PASSWORD 相同
# DATABASE_URL 端口为 3307（Docker 映射端口）
npm run auth:generate-keys   # 生成 RSA 密钥，登录/注册必需
cd ..
```

### 2. 安装依赖

```bash
npm run install:all
# 或在根目录执行：npm install（安装 concurrently）
npm install
```

### 3. 启动数据库（Docker）

```bash
npm run db:up
# 等价于：docker compose up -d db
```

首次启动会自动执行 `init/01-schema.sql` 建表（**仅空数据卷时**，已有数据的 volume 不会重新跑 init）。

**已有库升级**（例如新增 AI 表）：在 `backend/` 执行：

```bash
npm run db:migrate
```

脚本会读取 `backend/.env` 连接 Docker MySQL，按顺序执行 `database/migrations/*.sql`，并通过 `schema_migrations` 表记录已执行的 migration（重复运行安全）。执行结束后会自动：

1. 校验 `accounting-tool-db` 容器是否在运行（仅 `localhost:3307` 本地开发）
2. 查询 `information_schema` 确认 migration 中声明的表、索引均已存在

若校验失败，脚本以非零退出码结束。

MySQL 监听 **localhost:3307**。

#### 可选：本地 Chroma（AI 语义检索 / RAG）

AI 对话的 **精确查账**（「本月花了多少」）走 MySQL，**不依赖** Chroma。语义回忆（「上次三亚的消费」）需要向量库。

```bash
npm run chroma:pull    # 首次拉取 chromadb/chroma 镜像（pull 前 docker images 看不到属正常）
npm run chroma:up      # 启动 Chroma Docker（端口 8000，缺失镜像时自动 pull）
npm run chroma:check   # 诊断 heartbeat + Embedding 是否就绪
```

`CHROMA_URL` 默认 `http://localhost:8000`（`env.ts` 兜底，**不必**在 `backend/.env` 中重复配置）。未启动 Chroma 时 `/api/ai/chat` 仍可用，但 `ragAvailable: false`。详见 [ARCHITECTURE.md — RAG 与 Chroma](ARCHITECTURE.md#73-rag-与-chroma)。

### 4. 启动应用（宿主机）

**方式 A — 一个终端（推荐）：**

```bash
npm run dev
```

**方式 B — 两个终端：**

```bash
npm run dev:backend   # http://localhost:3000（自动 predev:backend → chroma:up）
npm run dev:frontend  # http://localhost:5173
```

根目录 `npm run dev` 会并发启动前后端，其中 backend 同样会先拉起 Chroma。若暂不需要 RAG，可在 `backend/` 下直接 `npm run dev` 跳过 Chroma。

前端已配置 Vite 代理，`/api` 转发到后端。

#### 移动端 UI（Vant + Tailwind）

- **Vant 4**：表单、TabBar、Toast、Dialog、列表等移动交互组件，按需自动导入
- **Tailwind CSS**：页面布局、卡片、间距与品牌色（主色 `#36B37E`）
- 主题变量见 `frontend/src/styles/vant-theme.css`；根组件 `van-config-provider` 同步深浅色模式
- Vant 与 Tailwind 共存约定见 [`frontend/STYLES.md`](frontend/STYLES.md)

### 5. 使用

1. 浏览器打开 `http://localhost:5173`
2. 注册账号并登录
3. 在「预算设置」中配置月度预算
4. 点击底部「➕」进行 AI 极速记账

#### 密码传输安全

- 数据库存储：用户密码使用 **bcrypt** 单向哈希，不存明文
- 网络传输：登录/注册/隐私锁要求 **RSA-OAEP** 加密提交 `encryptedPassword`
- 公钥接口：`GET /api/auth/public-key`（前端自动拉取）
- 私钥 `rsa-private.pem` 勿提交 Git

#### 登录性能说明

- 单次 `POST /api/auth/login` 约 **100–250ms**，其中 **bcrypt 密码比对**占主要耗时（安全设计，属正常现象）
- 登录/注册成功响应已包含完整 **profile**，前端不再额外请求 `GET /api/auth/profile`
- 若感觉「很慢」，在浏览器 DevTools → Network 查看：若 TTFB 达数秒，优先检查 Docker MySQL 是否运行、后端是否已启动
- 访问日志含 `responseTime` 与 `X-Request-Id`，便于对照慢请求

#### 后端日志

- 使用 **Pino** 结构化日志；开发环境人类可读格式（主进程同步输出），生产环境 JSON 输出到 stdout（便于 Docker 采集）
- 开发环境日志消息为 **英文 ASCII**，避免 Windows/macOS/Linux 终端编码差异导致乱码（与 RSA 等业务逻辑无关）
- 环境变量：`LOG_LEVEL`（默认开发 `debug`、生产 `info`）、`NODE_ENV`（`production` 时隐藏 500 错误详情）
- 每个请求自动记录访问日志（method、status、耗时），响应头含 `X-Request-Id` 便于排查
- 密码、Token 等敏感字段不会写入日志
- Windows 下默认无彩色日志，可在 `backend/.env` 设置 `LOG_COLOR=true` 开启（需终端支持 ANSI）

### 常见问题

| 问题 | 处理 |
|------|------|
| 本地配置读哪个 `.env`？ | Docker 用根目录 `.env`；后端用 `backend/.env`（见下方说明） |
| 数据库 schema 变更后如何升级？ | `cd backend && npm run db:migrate` |
| backend 连不上数据库 | 确认 `docker compose ps` 中 db 在运行；`DB_PASSWORD` 与根 `.env` 的 `MYSQL_ROOT_PASSWORD` 一致 |
| 端口 3307 被占用 | 修改 `docker-compose.yml` 端口映射，并同步改 `backend/.env` 的 `DB_PORT` / `DATABASE_URL` |
| 需要重置数据库 | `npm run db:down` 后执行 `docker volume rm accounting-tool_accounting_tool_db`（卷名以 `docker volume ls` 为准），再 `npm run db:up` |
| `npm run dev` 报错 | 使用 Node >= 20.19：`nvm use 22` |
| RSA / 登录失败 | 在 `backend/` 执行 `npm run auth:generate-keys`，确认 `.env` 中 `RSA_PRIVATE_KEY_PATH=./rsa-private.pem` |

### 环境变量说明（本地开发）

本地开发实际有 **两个** `.env`，职责不同：

| 文件 | 谁读取 | 用途 |
|------|--------|------|
| 项目根目录 `.env` | `docker compose` | MySQL 容器密码、库名（`MYSQL_ROOT_PASSWORD` 等） |
| `backend/.env` | 后端 `npm run dev` / `db:migrate` | 应用连接 DB、JWT、AI Key 等（`DB_HOST`、`DB_PASSWORD`、`ZHIPU_API_KEY`…） |

要点：

- 后端通过 `dotenv` 读取 **`backend/.env`**（在 `backend/` 目录下启动时生效）
- **`DB_PASSWORD` 必须与根目录 `.env` 的 `MYSQL_ROOT_PASSWORD` 一致**
- `.env.production.example` 仅用于生产 Docker 部署，本地开发不需要
- 前端开发一般无需 `.env`（Vite 代理 `/api` → `localhost:3000`）

### 手动导入表结构（可选）

未使用 Docker 自建 MySQL 时，可手动执行：

```bash
mysql -u root -p -P 3307 < database/schema.sql
```

## 项目结构

```
accounting-tool/
├── backend/           # Node.js API 服务
│   └── src/
│       ├── routes/    # 路由：auth, transactions, categories, budgets, families, reports
│       ├── services/  # AI 服务（分类、风险预判、消费报告）
│       └── config/    # 数据库、预设类目
├── frontend/          # Vue3 H5 前端
│   └── src/
│       ├── views/     # 10 个核心页面
│       ├── components/
│       ├── api/
│       └── stores/
└── database/
    └── schema.sql     # MySQL 表结构
```

## AI 模型配置

| 场景 | 模型 | 配置方式 |
|------|------|----------|
| 平台主力 | 智谱 GLM-4-Flash | 服务端 `ZHIPU_API_KEY` |
| 用户 BYOK | DeepSeek Chat | 个人中心保存 Key（AES 加密） |
| Embedding | 智谱 embedding-2 | 平台 `ZHIPU_API_KEY`（RAG 用） |
| 向量库 | Chroma | `CHROMA_URL`（生产 docker-compose 侧车） |

生产环境还需配置 `AI_KEY_ENCRYPTION_SECRET`（≥32 字符）用于 BYOK Key 加密。

| 变量 | 默认 | 说明 |
|------|------|------|
| `AI_CHAT_MEMORY_WINDOW` | 20 | Agent 上下文仅注入最近 N 条消息 |
| `AI_CHAT_RETENTION_DAYS` | 90 | 超期未更新会话自动清理天数，`0`=禁用 |

生产环境建议每日定时执行会话清理（cron 示例）：

```bash
0 3 * * * cd /path/to/accounting-tool/backend && npm run ai:cleanup-sessions
```

未配置 API Key 时，文本解析降级为本地关键词规则；对话降级为 SQL 模板回复。

DeepSeek 接入教程见 [`docs/guides/deepseek-byok-setup.md`](docs/guides/deepseek-byok-setup.md)。

知识库全量索引：`cd backend && npx tsx src/scripts/indexKnowledge.ts`

## 设计规范

- 主色：`#36B37E`（薄荷青）
- 警示色：`#FF8C38` / 危险色：`#F53F3F`
- 圆角：按钮 8px，卡片 12px
- 支持浅色/深色模式

## API 概览

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册 |
| POST | `/api/auth/login` | 登录 |
| GET | `/api/reports/dashboard` | 首页仪表盘 |
| POST | `/api/transactions/parse` | AI 文本解析 |
| POST | `/api/transactions` | 创建账单 |
| GET | `/api/reports/charts` | 图表数据 |
| GET | `/api/reports/ai-report` | AI 消费报告（含 narrative） |
| POST | `/api/ai/chat` | AI 对话 |
| PUT | `/api/ai/credentials/deepseek` | 保存 DeepSeek BYOK Key |
| POST | `/api/families` | 创建家庭群组 |

完整 API 见 `backend/src/routes/` 目录。

## 阅读后端代码

后端采用 Express 分层：`index.ts` 启动 → 中间件 → 路由 → 服务/Prisma。详细注释规范见 [`backend/COMMENTS.md`](backend/COMMENTS.md)。

### 目录职责

| 路径 | 职责 |
|------|------|
| `backend/src/index.ts` | 应用入口：RSA 初始化、Prisma 预热、中间件与路由挂载 |
| `backend/src/middleware/` | JWT 鉴权（`auth.ts`）、请求访问日志（`requestLogger.ts`） |
| `backend/src/routes/auth.ts` | 注册/登录/资料/隐私锁；RSA 传输 + bcrypt 存储 |
| `backend/src/services/passwordCryptoService.ts` | RSA-OAEP 解密前端密码 |
| `backend/src/services/aiService.ts` | 文本解析、预算风险、消费报告 |
| `backend/src/config/` | 数据库连接、profile 字段、预设类目 |
| `backend/src/routes/transactions.ts` | 账单 CRUD 与 AI 解析入口 |
| `backend/src/routes/reports.ts` | 仪表盘、图表、备份 |

### 登录请求链路

```mermaid
sequenceDiagram
  participant FE as 前端
  participant API as /api/auth
  participant RSA as passwordCryptoService
  participant DB as MySQL

  FE->>API: GET /public-key
  API-->>FE: RSA 公钥 Base64
  FE->>FE: Web Crypto 加密密码
  FE->>API: POST /login { username, encryptedPassword }
  API->>RSA: decryptPassword
  RSA-->>API: 明文密码
  API->>DB: 查用户 password_hash
  API->>API: bcrypt.compare
  API->>API: jwt.sign
  API-->>FE: { token, user profile }
```

1. 前端拉取公钥，用 RSA-OAEP 加密密码，只提交 `encryptedPassword`（拒绝明文 `password`）。
2. 后端解密 → 查库 → bcrypt 比对（主要耗时，属安全设计）→ 签发 JWT。
3. 响应含完整 `user` profile，前端无需再请求 `GET /profile`。

## 生产部署

适用于阿里云轻量服务器（2核2G）Docker 部署，含 Nginx + Let's Encrypt HTTPS。

### 部署 Checklist

1. **DNS**：域名 A 记录指向服务器 IP
2. **环境变量**：`cp .env.production.example .env.production`，填入 `JWT_SECRET`（≥32字符）、`MYSQL_ROOT_PASSWORD`、`CORS_ORIGIN`、`DOMAIN`
3. **RSA 密钥**：在 backend 目录运行 `npm run auth:generate-keys`，生产环境挂载 `rsa-private.pem` 到容器
4. **Nginx 域名**：编辑 `deploy/nginx/conf.d/app.conf`，将 `yourdomain.com` 替换为真实域名
5. **启动**：`docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build`（环境变量通过 compose 注入 backend 容器）
6. **HTTPS 证书**：首次部署运行 `DOMAIN=your.domain.com EMAIL=you@example.com sh deploy/certbot/init-letsencrypt.sh`
7. **健康检查**：`curl https://your.domain.com/api/health` 应返回 `{ "status": "ok" }`

### 安全自检

- [ ] HTTPS 有效，HTTP 自动跳转
- [ ] 生产环境 `/api/debug/error` 返回 404
- [ ] 登录连续 6 次失败返回 429
- [ ] 用户 A 无法访问用户 B 的账单（404）

### 已有库索引升级

若数据库已存在，执行：

```bash
mysql -u root -p accounting_tool < database/migrations/001-add-transactions-composite-index.sql
```

### 本地开发（不变）

```bash
npm run db:up    # 仅 MySQL
npm run dev      # 前后端热重载
```

### 手动部署（无 Docker）

```bash
cd backend && npm run build && npm start
cd frontend && npm run build
# 将 dist/ 部署到 Nginx，反向代理 /api 到后端，配置 HTTPS
```
