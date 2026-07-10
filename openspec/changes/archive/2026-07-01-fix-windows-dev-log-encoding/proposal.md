## Why

在 Windows（PowerShell / Cursor 集成终端）下运行 `npm run dev:backend` 时，Pino + pino-pretty 输出的中文日志出现乱码（如 `RSA 密钥已加载` 显示为 `RSA 瀵嗛挜宸插姞杞?`），且 ANSI 颜色转义序列残留为可见文本（如 `[39m`）。根因是 Windows 控制台默认代码页（常为 GBK/CP936）与 Node 输出的 UTF-8 不匹配，叠加 pino-pretty 的 `colorize` 在部分 Windows 终端下渲染异常。开发体验受损，难以阅读启动与访问日志。

## What Changes

- 在应用启动时于 Windows 环境强制 stdout/stderr 使用 UTF-8 编码
- 调整 pino-pretty 配置：在 Windows 或终端不支持颜色时禁用 `colorize`，避免 ANSI 转义码泄露
- 在 `backend` 开发脚本或根目录 `dev:backend` 脚本中增加跨平台 UTF-8 终端初始化（如 Windows 下 `chcp 65001`）
- 更新 `backend-logging` 规格：明确开发环境在 Windows 终端下中文日志应可读、无乱码
- 在 README「后端日志」小节补充 Windows 终端编码说明与可选排查步骤

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `backend-logging`：补充 Windows 开发环境下日志可读性（UTF-8 中文、无 ANSI 残留）的验收场景

## Impact

- **backend/**：`src/utils/logger.ts`、`src/index.ts`（启动时编码初始化）、`package.json`（dev 脚本，如需）
- **根目录**：`package.json` 中 `dev:backend` / `dev` 脚本（可选 UTF-8 包装）
- **frontend/**：无变更
- **database/**：无变更
- **README.md**：补充 Windows 日志乱码说明
