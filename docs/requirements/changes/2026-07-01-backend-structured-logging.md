# 后端结构化日志

| 字段 | 值 |
|------|-----|
| **变更 ID** | `backend-structured-logging` |
| **归档日期** | 2026-07-01 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `backend-logging` |

## 背景

后端仅有零散的 `console.log`，缺少统一日志模块、HTTP 访问日志、日志级别、请求 ID 和敏感信息脱敏，线上排查困难。

## 变更内容

- 引入 Pino + pino-http 结构化日志
- HTTP 中间件记录 method、path、status、耗时、requestId
- 开发环境 pino-pretty，生产 JSON 输出
- `LOG_LEVEL` 环境变量控制级别
- 禁止记录密码、JWT、RSA 密文等敏感信息

## 交付物

- `backend/src/utils/logger.ts` 统一日志模块
- `requestLogger` HTTP 访问日志中间件
- `backend-logging` OpenSpec 规格
- `.env.example` 日志配置项

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | logger、index.ts、errorHandler |
| frontend/ | 无变更 |
| database/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-01-backend-structured-logging/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-01-backend-structured-logging/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-01-backend-structured-logging/tasks.md) |
