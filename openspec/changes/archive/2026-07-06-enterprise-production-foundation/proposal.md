## Why

项目即将部署至阿里云轻量应用服务器（2 核 2G，Docker），目标用户规模 50–500 人。当前仅有 RSA 传输加密与 bcrypt 存储，缺少企业级常见攻击防护（SQL 注入审计、暴力破解限流、越权校验、HTTP 安全头）、生产部署编排与性能基线。需要在不影响现有业务功能的前提下，建立可上线、可扩展、可约束后续开发的安全与性能基础。

## What Changes

### Phase 1 — 安全加固与生产部署

- 新增安全中间件栈：`helmet`、CORS 白名单、分级 rate limit、请求体大小限制
- 启动时 env 校验（`JWT_SECRET` 等必填，生产环境 fail-fast）
- 全路由 zod 输入校验；审计并规范 raw SQL（仅参数化占位符）
- 资源归属校验（IDOR 防护）：写操作须验证 `user_id` 归属
- 生产禁用 debug 路由；500 响应不泄露堆栈
- 新增 `docker-compose.prod.yml`：Nginx + Certbot(Let's Encrypt) + Backend + Frontend 静态 + MySQL
- Nginx 负责 HTTPS 终结、HSTS、gzip、静态资源缓存、API 反代

### Phase 2 — 性能优化

- Dashboard 报表 SQL 并行化/合并；账单列表分页
- 数据库新增复合索引；`DATE_FORMAT` 改为范围查询以利用索引
- MySQL 2G 内存调优（`innodb_buffer_pool_size=256M` 等）
- 前端 Vite 生产构建 chunk 分割；Nginx gzip
- 前端 dashboard 短 TTL 内存缓存，减少重复请求

### Phase 3 — 开发规范沉淀

- 新增 3 份 OpenSpec spec，约束后续功能开发
- README 增加生产部署章节；`.cursor/rules/` 引用安全/性能规范
- 新功能开发流程：先写 delta spec → 实现 → checklist 自检

## Capabilities

### New Capabilities

- `production-security`: 生产环境 HTTP 安全、限流、输入校验、IDOR 防护、密钥管理与攻击面防护要求
- `api-performance`: API 与数据库性能基线（分页、SQL 数量、索引、前端懒加载与构建优化）
- `production-deployment`: Docker 生产编排、Nginx + Let's Encrypt HTTPS、环境变量与部署 checklist

### Modified Capabilities

- （无）— 现有 `user-auth-transport-security` 行为不变，仅叠加生产 env 校验与限流

## Impact

- **backend/**：`index.ts`、新增 `middleware/security.ts`、`config/env.ts`、`schemas/`；全部 `routes/*.ts` 加校验与归属检查；`package.json` 新增 helmet、express-rate-limit、zod
- **frontend/**：`vite.config.ts` 构建优化；`stores/` 缓存；`TransactionsView` 分页适配
- **database/**：`schema.sql` 新增复合索引；`SCHEMA.md` 同步索引说明
- **deploy/**（新建）：Nginx 配置、Certbot 脚本、`.env.production.example`
- **docker-compose.prod.yml**（新建）：生产全栈编排
- **openspec/specs/**：归档后新增 3 份主 spec
- **README.md**：生产部署指南
