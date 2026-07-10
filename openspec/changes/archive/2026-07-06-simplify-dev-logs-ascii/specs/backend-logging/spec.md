## MODIFIED Requirements

### Requirement: 统一结构化日志模块

系统 SHALL 提供集中式 Logger（基于 pino），供后端各模块引用，替代散落的 `console.*` 调用。

#### Scenario: 开发环境可读日志

- **WHEN** `NODE_ENV` 非 `production`
- **THEN** 日志以人类可读格式输出到 stdout
- **AND** 支持 `LOG_LEVEL` 环境变量过滤级别
- **AND** pretty 格式化在主进程同步完成（不使用 worker transport）
- **AND** 日志消息文本使用 ASCII 英文，确保 Windows/macOS/Linux 任意终端均可正确显示

#### Scenario: Windows 开发终端中文可读

- **WHEN** 在 Windows 上通过 `npm run dev:backend` 启动开发服务
- **THEN** 日志消息（如 `RSA key loaded`、`Server started`）在终端正确显示，不出现 Mojibake 或替换字符（``）

#### Scenario: 生产环境 JSON 日志

- **WHEN** `NODE_ENV` 为 `production`
- **THEN** 日志以单行 JSON 输出到 stdout
- **AND** 包含 `level`、`time`、`msg` 等标准字段
