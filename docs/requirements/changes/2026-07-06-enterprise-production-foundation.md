# 企业级生产基础（安全 / 性能 / 部署）

| 字段 | 值 |
|------|-----|
| **变更 ID** | `enterprise-production-foundation` |
| **归档日期** | 2026-07-06 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `production-security`、`api-performance`、`production-deployment` |

## 背景

项目即将部署阿里云轻量服务器（2核2G，Docker），目标 50–500 用户。现有仅 RSA + bcrypt，缺少企业级攻击防护、生产编排与性能基线，需建立可上线且约束后续开发的标准。

## 变更内容

**Phase 1 — 安全与部署**
- helmet、CORS 白名单、分级限流、zod 校验、IDOR 防护
- 生产 env fail-fast；`docker-compose.prod.yml` + Nginx + Let's Encrypt

**Phase 2 — 性能**
- Dashboard SQL 并行；账单分页；复合索引；Vite chunk 分割

**Phase 3 — 规范**
- 3 份 OpenSpec spec；README 生产部署；cursor rules

## 交付物

- `middleware/security.ts`、`config/env.ts`、`schemas/`
- `docker-compose.prod.yml`、`deploy/nginx/`、`.env.production.example`
- 数据库复合索引 migration
- 前端分页、dashboard 缓存、manualChunks
- `production-security` / `api-performance` / `production-deployment` spec

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | 安全中间件、全路由校验、reports/transactions 优化 |
| frontend/ | vite 构建、TransactionsView 分页、dashboard 缓存 |
| database/ | 新索引、SCHEMA.md 同步 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-06-enterprise-production-foundation/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-06-enterprise-production-foundation/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-06-enterprise-production-foundation/tasks.md) |
