# 登录链路延迟优化

| 字段 | 值 |
|------|-----|
| **变更 ID** | `optimize-auth-login-latency` |
| **归档日期** | 2026-07-02 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `user-auth-transport-security`（MODIFIED） |

## 背景

用户反馈登录慢。实测后端 login 约 120–230ms（bcrypt 属安全设计），但前端串行 RSA → login → fetchProfile 三次请求，感知延迟 300–500ms+；另有 Vite dev OOM 问题。

## 变更内容

- login/register 响应直接返回完整 profile，省去二次请求
- 启动时 Prisma 连接预热
- 缓存 RSA KeyObject，避免每次解密解析 PEM
- 确认 pino-http 记录 responseTime
- 前端 dev 增加 Node 堆内存上限

## 交付物

- 登录/注册 API 合并 profile 响应
- 前端 LoginView 跳过 fetchProfile
- README 登录耗时说明与 Network 排查指引

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | auth.ts、passwordCryptoService、index.ts |
| frontend/ | LoginView、user store、package.json dev 脚本 |
| database/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-02-optimize-auth-login-latency/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-02-optimize-auth-login-latency/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-02-optimize-auth-login-latency/tasks.md) |
