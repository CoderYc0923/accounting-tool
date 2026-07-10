# backend-logging

## Purpose

定义后端结构化日志、HTTP 访问日志、错误处理与敏感信息脱敏要求，支撑本地开发与生产环境可观测性。

## Requirements

### Requirement: 统一结构化日志模块

系统 SHALL 提供集中式 Logger（基于 pino），供后端各模块引用，替代散落的 `console.*` 调用。

#### Scenario: 开发环境可读日志

- **WHEN** `NODE_ENV` 非 `production`
- **THEN** 日志以人类可读格式输出到 stdout
- **AND** 支持 `LOG_LEVEL` 环境变量过滤级别
- **AND** pretty 格式化在主进程同步完成（不使用 worker transport），以确保 Windows 控制台编码一致

#### Scenario: Windows 开发终端中文可读

- **WHEN** 在 Windows 上通过 `npm run dev:backend` 启动开发服务（含 PowerShell 默认 CP936 终端）且日志消息包含中文
- **THEN** 终端显示正确中文（如 `RSA 密钥已加载`），不出现 Mojibake（如 `瀵嗛挜`）
- **AND** 日志行中不出现裸露的 ANSI 转义残留（如 `[39m`）

#### Scenario: 生产环境 JSON 日志

- **WHEN** `NODE_ENV` 为 `production`
- **THEN** 日志以单行 JSON 输出到 stdout
- **AND** 包含 `level`、`time`、`msg` 等标准字段

### Requirement: HTTP 访问日志

系统 SHALL 对每个 API 请求记录访问日志，包含 HTTP 方法、路径、状态码、响应耗时与 requestId。

#### Scenario: 成功请求被记录

- **WHEN** 客户端请求任意 `/api/*` 接口并完成响应
- **THEN** 日志记录 method、url、statusCode、responseTime
- **AND** 日志包含唯一 requestId

#### Scenario: 响应头回传 requestId

- **WHEN** API 请求处理完成
- **THEN** 响应包含 `X-Request-Id` 头（值为本次 requestId）
- **AND** 便于与客户端报错信息对照排查

### Requirement: 错误日志与客户端响应分离

系统 SHALL 在未捕获异常时记录完整错误对象（含 stack）到日志，但向客户端返回不泄露内部实现的通用错误信息。

#### Scenario: 生产环境 500 响应

- **WHEN** 路由抛出未处理异常且 `NODE_ENV` 为 `production`
- **THEN** 日志记录 error 级别及 stack
- **AND** 客户端收到 `{ message: '服务器错误' }` 或等价通用文案

#### Scenario: 开发环境便于调试

- **WHEN** `NODE_ENV` 非 `production` 且发生未捕获异常
- **THEN** 客户端可收到更具体的 `err.message`（可选）
- **AND** 日志仍记录完整 stack

### Requirement: 敏感信息不得写入日志

系统 SHALL NOT 在日志中输出密码、加密密码、完整 JWT、私钥等敏感数据。

#### Scenario: 登录请求日志

- **WHEN** 记录包含 `POST /api/auth/login` 的请求日志
- **THEN** 日志中不包含 `encryptedPassword` 或 `password` 字段明文
- **AND** `Authorization` 头若存在仅记录脱敏形式

### Requirement: 关键启动与依赖日志

系统 SHALL 在应用启动、数据库类目初始化、RSA 密钥加载等关键步骤输出结构化 info/warn/error 日志。

#### Scenario: 启动成功

- **WHEN** 服务监听端口成功
- **THEN** 记录 info 级别日志，包含监听端口

#### Scenario: RSA 未配置

- **WHEN** RSA 私钥加载失败
- **THEN** 记录 warn/error 级别结构化日志
- **AND** 不打印私钥内容
