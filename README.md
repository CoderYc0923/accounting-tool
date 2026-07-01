# AI智能记账

轻量化移动端 H5 记账应用，主打 AI 全自动智能记账、家庭多人联动、消费风控预警与数据可视化。

## 环境要求

- **Docker Desktop**（用于本地 MySQL）
- **Node.js >= 20.19**（推荐 22 LTS，Prisma 7 要求）
- **npm** 9+

本地开发采用 **混合模式**：数据库在 Docker 中运行，前后端在宿主机热重载开发。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Vue 3 + Vite + TypeScript + TailwindCSS + Pinia + Chart.js |
| 后端 | Node.js + Express + TypeScript |
| 数据库 | MySQL 8.x |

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

首次启动会自动执行 `init/01-schema.sql` 建表（仅空数据卷时）。MySQL 监听 **localhost:3307**。

### 4. 启动应用（宿主机）

**方式 A — 一个终端（推荐）：**

```bash
npm run dev
```

**方式 B — 两个终端：**

```bash
npm run dev:backend   # http://localhost:3000
npm run dev:frontend  # http://localhost:5173
```

前端已配置 Vite 代理，`/api` 转发到后端。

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

#### 后端日志

- 使用 **Pino** 结构化日志；开发环境彩色可读，生产环境 JSON 输出到 stdout（便于 Docker 采集）
- 环境变量：`LOG_LEVEL`（默认开发 `debug`、生产 `info`）、`NODE_ENV`（`production` 时隐藏 500 错误详情）
- 每个请求自动记录访问日志（method、status、耗时），响应头含 `X-Request-Id` 便于排查
- 密码、Token 等敏感字段不会写入日志

### 常见问题

| 问题 | 处理 |
|------|------|
| backend 连不上数据库 | 确认 `docker compose ps` 中 db 在运行；`DB_PASSWORD` 与根 `.env` 的 `MYSQL_ROOT_PASSWORD` 一致 |
| 端口 3307 被占用 | 修改 `docker-compose.yml` 端口映射，并同步改 `backend/.env` 的 `DB_PORT` / `DATABASE_URL` |
| 需要重置数据库 | `npm run db:down` 后执行 `docker volume rm accounting-tool_accounting_tool_db`（卷名以 `docker volume ls` 为准），再 `npm run db:up` |
| `npm run dev` 报错 | 使用 Node >= 20.19：`nvm use 22` |
| RSA / 登录失败 | 在 `backend/` 执行 `npm run auth:generate-keys`，确认 `.env` 中 `RSA_PRIVATE_KEY_PATH=./rsa-private.pem` |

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

## AI 模型配置（零成本）

| 场景 | 模型 | 环境变量 |
|------|------|----------|
| 主力（分类/诊断） | 智谱 GLM-4-Flash | `ZHIPU_API_KEY` |
| 兜底（短文本识别） | 豆包 Lite | `DOUBAO_API_KEY` |
| 辅助（报告文案） | Agnes-2.0-Flash | `AGNES_API_KEY` |

未配置 API Key 时，系统自动使用本地关键词规则引擎，功能仍可正常使用。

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
| GET | `/api/reports/ai-report` | AI 消费报告 |
| POST | `/api/families` | 创建家庭群组 |

完整 API 见 `backend/src/routes/` 目录。

## 生产部署

```bash
# 后端
cd backend && npm run build && npm start

# 前端
cd frontend && npm run build
# 将 dist/ 部署到 Nginx 等静态服务器，并反向代理 /api 到后端
```
