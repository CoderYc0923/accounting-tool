## Why

用户反馈 `npm run dev:backend` 仍显示 `RSA 瀵嗛挜宸插姞杞?`（UTF-8 被 GBK 终端误读），而 Agent 单次 `tsx` 验证显示正常。两次修复（`chcp 65001`、主进程 sync pretty）在 **PowerShell + npm + tsx watch** 链路下仍不足：`chcp` 在 Node 子进程内执行无法可靠改变 PowerShell 宿主对 stdout 的解码方式。需要在 Logger 层检测 Windows 控制台代码页，对 CP936 终端自动 GBK 转码输出，并在 `backend` dev 脚本启动前设置 UTF-8。

## What Changes

- 新增 `backend/src/utils/consoleStream.ts`：Windows 下检测代码页（936 vs 65001），非 UTF-8 时对 pretty 输出做 **GBK 转码**（依赖 `iconv-lite`）
- `logger.ts` 将 `pinoPretty()` 输出接入 `consoleStream`，确保 PowerShell 默认 CP936 下中文可读
- `backend/package.json` 的 `dev` 脚本改为 `chcp 65001 >nul 2>&1 && tsx watch src/index.ts`（同 shell 内先于 tsx 执行）
- 保留 `consoleEncoding.ts` 作为 UTF-8 路径优化；GBK 转码作为 CP936 兜底
- 更新 README：解释 Agent 验证与用户终端差异；PowerShell 可选 `[Console]::OutputEncoding = UTF8`
- **Non-Goals**：不改 RSA 业务逻辑、不改 API、不强制用户换终端

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `backend-logging`：Windows CP936 终端下中文日志 MUST 可读（含 `npm run dev:backend` + PowerShell 实测）

## Impact

- **backend/**：`src/utils/logger.ts`、`src/utils/consoleStream.ts`（新建）、`package.json`（dev 脚本 + `iconv-lite` 依赖）
- **frontend/**、**database/**：无变更
- **README.md**：补充说明
