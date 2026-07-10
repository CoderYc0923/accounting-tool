## Why

上一变更 `fix-windows-dev-log-encoding` 通过 `chcp 65001` 与关闭 `colorize` 尝试修复 Windows 下中文日志乱码，但用户反馈 `npm run dev:backend` 仍出现 `RSA 瀵嗛挜宸插姞杞?` 等 Mojibake。根因并非 RSA 加解密逻辑本身，而是 **Pino 开发环境使用 `transport: { target: 'pino-pretty' }` 会启动 worker 线程写 stdout**，该线程在 Windows 上无法可靠继承主进程的控制台 UTF-8 代码页；父脚本 `dev-backend.mjs` 中的 `chcp` 也不作用于子进程 `tsx`。需要在 Logger 层改用主进程内同步 pretty stream，并确保编码初始化在 Logger 实例化之前执行。

## What Changes

- 开发环境 **弃用 Pino worker transport**，改为在主进程使用 `pino-pretty` 同步 stream（已验证 Windows 下中文可读）
- 在 `logger.ts` 模块顶部引入 `consoleEncoding`，保证编码初始化早于 Pino 创建
- 增强 `consoleEncoding.ts`：在 Windows 主进程内执行 `chcp 65001`（stderr 静默，避免污染日志）
- 简化根目录 `dev:backend` 脚本，移除无效的 wrapper `dev-backend.mjs`（`chcp` 对子进程无效）
- 更新 README：澄清 **RSA 加密与日志乱码无关**；乱码来自 Windows 控制台编码 + Pino worker 输出方式
- **Non-Goals**：不改 RSA 加解密、不改 API 行为、不强制日志改英文

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `backend-logging`：明确开发环境 pretty 输出 MUST 在主进程完成，Windows 下中文日志验收必须通过 `npm run dev:backend` 实测

## Impact

- **backend/**：`src/utils/logger.ts`、`src/utils/consoleEncoding.ts`
- **根目录**：`package.json`（恢复/简化 `dev:backend`）、删除 `scripts/dev-backend.mjs`
- **frontend/**、**database/**：无变更
- **README.md**：补充说明
