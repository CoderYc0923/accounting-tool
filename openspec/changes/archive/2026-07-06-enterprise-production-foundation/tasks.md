## Phase 1 — 安全加固（backend/）

- [x] 1.1 安装依赖：`helmet`、`express-rate-limit`、`zod`；更新 `backend/package.json`
- [x] 1.2 新建 `backend/src/config/env.ts`：zod 校验 `JWT_SECRET`、`CORS_ORIGIN`、`DATABASE_URL` 等；生产 fail-fast
- [x] 1.3 新建 `backend/src/middleware/security.ts`：helmet、cors 白名单、全局限流、auth 严格限流
- [x] 1.4 修改 `backend/src/index.ts`：挂载 security 中间件；JSON limit 降至 1mb；生产禁用 debug 路由；启动调用 env 校验
- [x] 1.5 修改 `backend/src/middleware/auth.ts`：移除 `JWT_SECRET || 'secret'` 回退，改用 env.ts 导出值
- [x] 1.6 新建 `backend/src/schemas/` 目录：auth、transactions、categories、budgets、families 各 route 的 zod schema
- [x] 1.7 改造 `backend/src/routes/*.ts`：接入 zod 校验 middleware；写操作加资源归属校验（IDOR）
- [x] 1.8 审计 `backend/src/routes/reports.ts` 及全部 `query()` 调用：确认参数化，添加禁止拼接注释

## Phase 1 — 生产部署（deploy/ + docker）

- [x] 1.9 新建 `deploy/nginx/nginx.conf` 与 `deploy/nginx/conf.d/app.conf`：gzip、limit_req、SSL、反代、SPA fallback
- [x] 1.10 新建 `deploy/certbot/init-letsencrypt.sh`：Let's Encrypt 首次申请脚本
- [x] 1.11 新建 `docker-compose.prod.yml`：nginx + backend + frontend + mysql，含 mem_limit 与 healthcheck
- [x] 1.12 新建 `backend/Dockerfile` 与 `frontend/Dockerfile`（multi-stage build）
- [x] 1.13 新建 `.env.production.example`：列出全部生产环境变量及中文说明
- [x] 1.14 验证：本地 `docker compose -f docker-compose.prod.yml config` 语法正确

## Phase 2 — 数据库优化（database/）

- [x] 2.1 `database/schema.sql` 新增 `idx_transactions_user_deleted_date` 复合索引
- [x] 2.2 编写 `database/migrations/001-add-transactions-composite-index.sql` 供已有库升级
- [x] 2.3 同步 `database/SCHEMA.md` 索引章节
- [x] 2.4 `docker-compose.prod.yml` MySQL 配置：`innodb_buffer_pool_size=256M`、`max_connections=50`、slow_query_log

## Phase 2 — 后端性能（backend/）

- [x] 2.5 `backend/src/routes/reports.ts`：dashboard 查询改 `Promise.all` 并行
- [x] 2.6 `backend/src/routes/reports.ts`：所有 `DATE_FORMAT` 条件改为日期范围比较
- [x] 2.7 `backend/src/routes/transactions.ts`：列表接口加分页（page/pageSize/total/data）
- [x] 2.8 `backend/src/config/db.ts`：生产环境连接池 `connectionLimit=10`

## Phase 2 — 前端性能（frontend/）

- [x] 2.9 `frontend/vite.config.ts`：生产 build 配置 manualChunks（vue/vant/charts）
- [x] 2.10 `frontend/src/views/TransactionsView.vue`：适配分页 API
- [x] 2.11 `frontend/src/stores/` 或 composable：dashboard 数据短 TTL 内存缓存（60s）

## Phase 3 — 规范沉淀（docs + openspec + rules）

- [x] 3.1 README 新增「生产部署」章节：DNS、env、Docker 启动、Certbot、健康检查、安全自检
- [x] 3.2 新建 `.cursor/rules/production-standards.mdc`：引用 production-security、api-performance spec 要点
- [x] 3.3 更新 `backend/.env.example`：补充 `CORS_ORIGIN` 说明
- [x] 3.4 归档变更后确认 `openspec/specs/` 包含 3 份新主 spec

## 验证

- [x] 4.1 安全：生产模式下 debug 路由 404；JWT 缺失拒绝启动；登录超 5 次返回 429
- [x] 4.2 安全：用户 A 无法访问用户 B 的 transaction（404）
- [x] 4.3 性能：dashboard 响应时间较优化前减少（DevTools Network 对比）
- [x] 4.4 性能：transactions 列表分页正常，第 2 页数据正确
- [x] 4.5 部署：`docker compose -f docker-compose.prod.yml up -d` 后 `/api/health` 返回 200
- [x] 4.6 构建：`frontend npm run build` 产物含独立 vue/vant/charts chunk
