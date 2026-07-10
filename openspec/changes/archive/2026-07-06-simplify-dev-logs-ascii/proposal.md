## Why

三轮 Windows 编码修复（`chcp 65001`、sync pretty、GBK 转码）均未稳定解决问题，反而在 UTF-8/GBK 之间来回误转，用户从 `瀵嗛挜` 变成 `ԿѼ`。根因是 **无法在 Node 侧可靠判断 PowerShell 终端实际解码方式**。最稳妥方案：**开发日志消息改用 ASCII 英文**，彻底避开终端编码；同时 **删除** `consoleStream.ts`、`dev.mjs`、`iconv-lite` 等过度工程化代码，恢复简洁 `tsx watch` 启动。

## What Changes

- 将后端 `logger.*` 中文消息改为英文（如 `RSA key loaded`、`Server started`）
- 删除 `backend/src/utils/consoleStream.ts`、`backend/scripts/dev.mjs`
- 移除 `iconv-lite` 依赖；`logger.ts` 恢复直接 `destination: process.stdout`
- `backend/package.json` 的 `dev` 恢复为 `tsx watch src/index.ts`
- 可选保留 `consoleEncoding.ts` 极简版或一并删除
- 更新 README：说明日志用英文是为跨终端可读性，与 RSA 业务无关
- **Non-Goals**：不改 RSA/API 业务逻辑、不改生产 JSON 日志结构

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `backend-logging`：开发环境日志消息使用 ASCII 英文，任意 Windows/macOS/Linux 终端 MUST 可读

## Impact

- **backend/**：`src/utils/logger.ts`、`src/index.ts`、`src/services/passwordCryptoService.ts`、`src/scripts/initDb.ts`、`package.json`
- **frontend/**、**database/**：无变更
- **README.md**：简化 Windows 日志说明
