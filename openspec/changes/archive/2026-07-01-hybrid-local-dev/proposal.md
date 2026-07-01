## Why

项目已具备 Docker MySQL 与本地 `npm run dev` 能力，但 `docker-compose.yml` 仍包含未就绪的 backend/frontend 服务（frontend 无 Dockerfile），README 仍描述手动导入 SQL 的旧流程，根目录与 `backend/.env` 环境变量也未对齐。需要明确并跑通「混合本地开发」：Docker 只跑数据库，应用在宿主机热重载开发。

## What Changes

- 将 `docker-compose.yml` 调整为**本地开发默认仅启动 db 服务**；完整应用容器化移至后续测试部署变更（本变更不实现生产/测试镜像部署）
- 统一根目录 `.env` / `.env.example` 与 `backend/.env.example` 的数据库变量说明（密码、端口 3307）
- 在根 `package.json` 增加便捷脚本（如启动 DB、并行 dev）
- 更新 `README.md` 快速开始为混合模式三步：起 DB → 起 backend → 起 frontend
- 补充首次初始化说明（RSA 密钥、`npm run auth:generate-keys`、Prisma/类目初始化）
- 移除或注释 compose 中误导性的 backend/frontend 服务块，避免新人 `docker compose up` 构建失败

## Capabilities

### New Capabilities

- `local-dev-workflow`：定义混合本地开发的启动顺序、环境配置与验收标准

### Modified Capabilities

- （无）不涉及已归档规格的 REQUIREMENTS 变更

## Impact

- **根目录**：`docker-compose.yml`、`.env.example`、`package.json`、`README.md`
- **backend/**：`.env.example` 注释对齐（如需）；无业务代码变更
- **frontend/**：无代码变更（Vite 代理已指向 localhost:3000）
- **database/**：继续通过 `init/` 或现有 schema 由 Docker MySQL 初始化
