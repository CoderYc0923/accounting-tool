## 1. Docker 与根目录环境（根目录）

- [x] 1.1 精简 `docker-compose.yml`：移除 backend/frontend 服务，仅保留 `db` 及 volume/init 配置
- [x] 1.2 新增根目录 `.env.example`（`MYSQL_ROOT_PASSWORD`、`MYSQL_DATABASE`），与现有 `.env` 对齐说明
- [x] 1.3 检查 `init/` 目录：确保 Docker 首次启动能初始化 `accounting_tool` 库表（不足则补充 schema 脚本或文档步骤）

## 2. 便捷脚本（根目录 package.json）

- [x] 2.1 增加 `db:up`、`db:down`、`db:logs` 脚本
- [x] 2.2 可选：增加 `dev` 脚本并行启动前后端（`concurrently` 或文档双终端方案二选一）

## 3. Backend 环境对齐（backend/）

- [x] 3.1 更新 `backend/.env.example` 注释：说明 `DB_PASSWORD` 须与根 `.env` 的 `MYSQL_ROOT_PASSWORD` 一致
- [x] 3.2 确认 `DATABASE_URL` 示例使用 `localhost:3307`

## 4. 文档（README.md）

- [x] 4.1 重写「快速开始」为混合模式：Docker DB → backend dev → frontend dev
- [x] 4.2 补充前置条件：Docker Desktop、Node >= 20.19、RSA 密钥生成
- [x] 4.3 添加常见问题：密码不一致、3307 端口占用、volume 重置

## 5. 验证

- [x] 5.1 `docker compose up -d db` 后 backend `npm run dev` 可连库并响应 `/api/health`
- [x] 5.2 frontend `npm run dev` 可打开登录页并完成注册
- [x] 5.3 `docker compose config` 不再包含 frontend build
