## Why

当前后端仅有零散的 `console.log` / `console.error`（启动、错误处理、RSA 初始化等），**没有统一的日志模块**，也缺少 HTTP 请求日志、日志级别、请求关联 ID 和敏感信息脱敏。线上或测试环境出问题时难以按时间、接口、用户维度排查，不符合企业级可观测性的最低要求。

## What Changes

- 引入结构化日志库（**pino** + **pino-http**），统一 `backend/src/utils/logger.ts`（或 `config/logger.ts`）
- 增加 HTTP 访问日志中间件：记录 method、path、status、耗时、requestId
- 开发环境可读格式（pino-pretty），生产环境 JSON 输出到 stdout（便于 Docker / 日志采集）
- 改造 `errorHandler` 与关键启动路径，使用 logger 替代 `console.*`
- 通过 `LOG_LEVEL` 环境变量控制级别（默认 development: debug，production: info）
- 日志安全规范：禁止记录密码、JWT、RSA 密文、完整 Authorization 头
- **Non-Goals（本变更不做）**：接入 ELK/Loki/Datadog、日志持久化到文件、前端日志上报

## Capabilities

### New Capabilities

- `backend-logging`：定义结构化日志、HTTP 访问日志、错误日志与敏感信息脱敏的验收要求

### Modified Capabilities

- （无）

## Impact

- **backend/**：`package.json` 新增 `pino`、`pino-http`、`pino-pretty`（dev）；`src/index.ts`、`src/middleware/auth.ts`（errorHandler）、`src/utils/logger.ts`（新建）、`.env.example`
- **frontend/**：无变更
- **database/**：无变更
- **README.md**：补充日志相关环境变量说明（可选，tasks 中体现）
