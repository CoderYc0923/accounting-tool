## Context

### 部署目标

| 项 | 值 |
|----|-----|
| 云平台 | 阿里云轻量应用服务器 |
| 规格 | 2 核 2G |
| 容器化 | Docker Compose |
| 域名 | 阿里云 DNS |
| HTTPS | Nginx + Let's Encrypt（Certbot 自动续期） |
| 用户规模 | 50–500 注册用户，日活 50–200 |

### 现状缺口

- 无 `helmet`、rate limit、CORS 白名单
- `JWT_SECRET` 存在 `'secret'` 回退默认值
- 无启动 env 校验；生产 debug 路由未隔离
- 仅 `docker-compose.yml` 用于本地 MySQL，无生产编排
- 报表接口多次串行 SQL；部分查询使用 `DATE_FORMAT` 导致索引失效
- 无 OpenSpec 规范约束后续 API 开发

### 2G 内存预算

| 组件 | 内存上限 |
|------|----------|
| MySQL | ~700MB（`innodb_buffer_pool_size=256M`） |
| Node backend | ~300MB |
| Nginx | ~32MB |
| OS + Docker 开销 | ~500MB |
| **合计** | ~1.5GB，留 ~500MB 缓冲 |

**不引入 Redis** — 单实例进程内限流与短 TTL 缓存足够。

## Goals / Non-Goals

**Goals:**

- 覆盖 OWASP Top 10 中与本项目相关的威胁（注入、越权、暴力破解、信息泄露、错误配置）
- 提供一键生产 Docker 编排，含 HTTPS 自动续期
- 建立可量化的 API/DB 性能基线
- 沉淀 OpenSpec spec，后续功能必须遵守

**Non-Goals:**

- WAF / CDN / DDoS 高防（轻量服务器级别，依赖 Nginx 基础限流）
- 多实例水平扩展 / Redis 集群
- 完整 APM 监控平台（仅 health check + 慢查询日志）
- 改动 RSA/bcrypt 安全模型

## Decisions

### 1. 安全中间件挂载顺序

```
requestLogger → helmet → cors(whitelist) → rateLimit(global) → express.json(1mb) → routes → errorHandler
```

认证路由（login/register）额外挂载严格 rate limit：5 次 / 15 分钟 / IP。

### 2. 输入校验 — zod

- 每个路由文件配套 schema（`backend/src/schemas/`）
- 校验失败返回 400 + 统一 `{ message, errors? }` 格式
- 禁止在 raw SQL 中拼接用户输入；Prisma 优先，raw SQL 仅 `?` 占位符

### 3. IDOR 防护模式

所有涉及资源 ID 的写/读操作：

```typescript
const tx = await prisma.transactions.findFirst({
  where: { id, user_id: req.userId, deleted_at: null },
});
if (!tx) return res.status(404).json({ message: '未找到' });
```

家庭 scope 资源额外校验 `family_members` 归属。

### 4. JWT 生产校验

`config/env.ts` 启动时：

- `NODE_ENV=production` 时 `JWT_SECRET` 必填且 ≥ 32 字符
- 缺失则 `process.exit(1)` 并 log 明确原因
- 移除 `|| 'secret'` 回退

### 5. 生产 Docker 拓扑

```
                    ┌─────────────┐
  Internet :443 ──► │   Nginx     │ ──► /api/* → backend:3000
                    │  (Certbot)  │ ──► /*     → frontend static
                    └──────┬──────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
         backend:3000   frontend    mysql:3306
         (Node 20)     (dist/)     (MySQL 8)
```

文件结构：

```
deploy/
  nginx/nginx.conf          # 主配置：gzip, limit_req, proxy, ssl
  nginx/conf.d/app.conf     # 站点：域名、证书路径、反代规则
  certbot/init-letsencrypt.sh
docker-compose.prod.yml
.env.production.example
```

Certbot 使用 webroot 模式，Nginx 提供 `/.well-known/acme-challenge/`。

### 6. CORS 策略

```typescript
cors({
  origin: process.env.CORS_ORIGIN?.split(',') || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});
```

生产 `.env` 设置 `CORS_ORIGIN=https://yourdomain.com`。

### 7. CSRF 策略

当前 SPA 使用 `Authorization: Bearer` + `localStorage`，非 Cookie 会话，CSRF 风险低。规范明确：

- 禁止将 JWT 改为 HttpOnly Cookie 而不加 CSRF 防护
- 若未来引入 Cookie 鉴权，须同步实现 CSRF token

### 8. Dashboard SQL 优化

`reports.ts` dashboard 端点：

- 5 条独立查询 → `Promise.all` 并行（Phase 2 第一步，低风险）
- 后续可选合并为 1–2 条 SQL（Phase 2 第二步）

`DATE_FORMAT(transaction_date, '%Y-%m')` → `transaction_date >= ? AND transaction_date < ?`。

### 9. 数据库索引

新增：

```sql
CREATE INDEX idx_transactions_user_deleted_date
  ON transactions(user_id, deleted_at, transaction_date);
```

覆盖列表查询与月度统计。

### 10. 前端构建优化

`vite.config.ts` 生产模式：

```typescript
build: {
  rollupOptions: {
    output: {
      manualChunks: {
        vue: ['vue', 'vue-router', 'pinia'],
        vant: ['vant'],
        charts: ['chart.js'],
      },
    },
  },
},
```

Nginx 对带 hash 静态资源设置 `Cache-Control: public, max-age=31536000, immutable`。

### 11. 开发规范落地

归档后 `openspec/specs/` 新增：

- `production-security/spec.md`
- `api-performance/spec.md`
- `production-deployment/spec.md`

`.cursor/rules/production-standards.mdc` 引用上述 spec，Agent 新功能开发时自动遵循。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 2G 内存 OOM | Docker `mem_limit`；MySQL buffer pool 256M；连接池 limit=10 |
| Let's Encrypt 续期失败 | Certbot cron + 文档说明手动续期；监控证书过期 |
| rate limit 误伤 NAT 用户 | 登录限流 5/15min 足够宽松；全局限流 100/min/IP |
| zod 校验增加开发量 | 提供 route template + 现有路由作为范例 |
| 索引变更需迁移 | 提供 ALTER SQL；文档说明生产执行步骤 |

## Migration Plan

1. **Phase 1**：合并安全中间件 + env 校验 → 生产 Docker 编排 → 本地 `docker compose -f docker-compose.prod.yml` 验证
2. **Phase 2**：索引 migration SQL → 后端 SQL 优化 → 前端分页/构建
3. **Phase 3**：OpenSpec spec 归档 → README + cursor rules
4. **上线**：DNS 指向服务器 → 运行 certbot init → `docker compose -f docker-compose.prod.yml up -d`

回滚：保留现有 `docker-compose.yml`（仅 MySQL dev）；生产 compose 独立，不影响本地混合开发。

## Open Questions

- （无）— 部署域名与 Certbot 邮箱在实现阶段写入 `.env.production.example` 占位符
