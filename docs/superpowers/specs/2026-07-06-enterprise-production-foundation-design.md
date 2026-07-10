# 企业级生产基础 — 设计文档

> 日期：2026-07-06  
> 变更：`enterprise-production-foundation`  
> 状态：已批准，待实现

## 背景

AI 智能记账应用即将部署至阿里云轻量应用服务器（2 核 2G，Docker），目标 50–500 用户。需要在现有 RSA 传输加密 + bcrypt 存储基础上，补齐企业级攻击防护、生产部署编排、性能基线与后续开发规范。

## 约束

| 项 | 值 |
|----|-----|
| 服务器 | 阿里云轻量 2 核 2G |
| 部署 | Docker Compose 单节点 |
| HTTPS | Nginx + Let's Encrypt |
| 缓存 | 不引入 Redis（内存不足） |
| 技术栈 | 不变（Express + Vue 3 + MySQL 8） |

## 三阶段方案

### Phase 1：安全加固 + 生产部署

**攻击面覆盖：**

- SQL 注入：Prisma 参数化 + raw SQL 仅 `?` 占位符，全面审计
- XSS：Helmet CSP + 输入长度/格式校验
- CSRF：Bearer JWT 模式（非 Cookie），文档禁止无 CSRF 的 Cookie 鉴权
- 暴力破解：登录/注册 5 次/15 分钟/IP
- DDoS/滥用：全局限流 100 次/分钟/IP + Nginx limit_req
- JWT 伪造：生产 JWT_SECRET ≥ 32 字符，缺失拒绝启动
- IDOR：所有写操作验证 user_id 归属
- 信息泄露：生产禁用 debug 路由，500 不暴露堆栈

**中间件顺序：**

```
requestLogger → helmet → cors → rateLimit → json(1mb) → routes → errorHandler
```

**Docker 拓扑：**

```
Internet → Nginx (443/80, TLS) → /api/* → backend:3000
                                 → /*     → frontend static
                                 → mysql:3306 (internal)
```

### Phase 2：性能优化

**后端：**
- Dashboard SQL 并行化（Promise.all）
- DATE_FORMAT → 日期范围查询
- 账单列表分页（默认 20 条/页）
- 连接池 limit=10

**数据库：**
- 新增索引 `(user_id, deleted_at, transaction_date)`
- innodb_buffer_pool_size=256M
- slow_query_log 阈值 1s

**前端：**
- Vite manualChunks（vue/vant/charts）
- Nginx gzip + 静态资源 immutable 缓存
- Dashboard 60s 内存缓存

### Phase 3：开发规范

新增 OpenSpec spec：
- `production-security` — 新 API 必须校验 + 归属检查 + 限流
- `api-performance` — 列表分页、SQL ≤ 3 条、路由懒加载
- `production-deployment` — Docker 编排标准、env 模板、部署 checklist

## 内存预算（2G）

| 组件 | 上限 |
|------|------|
| MySQL | 768M |
| Backend | 384M |
| Nginx | 32M |
| 系统缓冲 | ~500M |

## 交付物

- `docker-compose.prod.yml`
- `deploy/nginx/`、`deploy/certbot/`
- `backend/src/middleware/security.ts`
- `backend/src/config/env.ts`
- `backend/src/schemas/`
- 3 份 OpenSpec spec
- README 生产部署章节
- `.cursor/rules/production-standards.mdc`

## 不在范围内

- WAF / CDN / 高防
- 多实例水平扩展
- 完整 APM 监控
- 改动 RSA/bcrypt 模型

## OpenSpec 引用

- 变更目录：`openspec/changes/enterprise-production-foundation/`
- Proposal / Design / Tasks / Specs 均已生成
- 实现：运行 `/opsx:apply`
