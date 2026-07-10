## MODIFIED Requirements

### Requirement: 统一结构化日志模块

系统 SHALL 提供集中式 Logger（基于 pino），供后端各模块引用，替代散落的 `console.*` 调用。

#### Scenario: 开发环境可读日志

- **WHEN** `NODE_ENV` 非 `production`
- **THEN** 日志以人类可读格式输出到 stdout
- **AND** 支持 `LOG_LEVEL` 环境变量过滤级别
- **AND** pretty 格式化在主进程同步完成（不使用 worker transport）

#### Scenario: Windows 开发终端中文可读

- **WHEN** 在 Windows 上通过 `npm run dev:backend` 启动开发服务（含 PowerShell 默认 CP936 终端）且日志消息包含中文
- **THEN** 终端显示正确中文（如 `RSA 密钥已加载`），不出现 Mojibake（如 `瀵嗛挜`）
- **AND** 日志行中不出现裸露的 ANSI 转义残留（如 `[39m`）
- **AND** 系统 SHALL 在控制台为 CP936 时自动 GBK 转码输出，为 UTF-8（65001）时直通 UTF-8

#### Scenario: 生产环境 JSON 日志

- **WHEN** `NODE_ENV` 为 `production`
- **THEN** 日志以单行 JSON 输出到 stdout
- **AND** 包含 `level`、`time`、`msg` 等标准字段
