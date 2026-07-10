## Why

Windows 上执行 `npm run dev:frontend` 时 Vite 无法启动，报错 `fatal error: out of memory allocating heap arena map`，随后 `failed to load config from vite.config.js` 与 esbuild `The service was stopped`。堆栈为 **Go runtime**（esbuild 子进程），并非 Node V8 OOM；现有 `--max-old-space-size=4096` 反而可能在 8GB 机器上挤占 esbuild 所需内存。此外仓库同时跟踪了 `vite.config.js` 与 `vite.config.ts` 重复配置，Vite 优先加载 `.js` 产物，增加混淆与维护风险。

## What Changes

- 删除并 gitignore 误提交的 `frontend/vite.config.js`、`frontend/vite.config.d.ts` 等 TS 编译产物，**仅以 `vite.config.ts` 为配置源**
- 调整 `frontend/package.json` dev 脚本：显式 `--config vite.config.ts`；将 Node 堆上限从 4096 降至 2048（或按需可配置），避免与 esbuild 争抢物理内存
- 可选：Vite `optimizeDeps` / 减少 dev 启动负担的轻量配置（若仍 OOM）
- 更新 README 与 `local-dev-workflow` spec：说明 Windows 前端 dev 内存要求、勿同时开过多 Node 进程、故障排查步骤

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `local-dev-workflow`：前端 dev 启动 SHALL 在 Windows 典型 8GB 环境下可成功；文档 SHALL 说明 Vite/esbuild OOM 排查

## Impact

- **frontend/**：`package.json` dev 脚本、`vite.config.ts`（如需）、`.gitignore`；删除 `vite.config.js`、`vite.config.d.ts`
- **根目录**：`README.md` 混合开发故障排查小节
- **database/**：无
- **backend/**：无
