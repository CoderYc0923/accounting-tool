## Context

**复现日志（2026-07-09，Windows，Node v22.16.0）**

```
> node --max-old-space-size=4096 ./node_modules/vite/bin/vite.js
fatal error: out of memory allocating heap arena map
runtime stack: runtime/panic.go ... internal/cpu/cpu_x86.go
failed to load config from .../frontend/vite.config.js
Error: The service was stopped (esbuild)
```

**分析**

| 现象 | 结论 |
|------|------|
| 堆栈含 `runtime/malloc.go`、`internal/cpu` | 崩溃发生在 **esbuild（Go）** 进程，非 Node V8 |
| 已有 `--max-old-space-size=4096` | Node 预占 4GB，宿主机若 8GB 且多 Node 进程，esbuild 启动时系统内存不足 |
| 存在 `vite.config.js` + `vite.config.ts` 均被 git 跟踪 | Vite 配置解析优先 `.js`，易加载过时产物 |
| 历史变更 `2026-07-02-optimize-auth-login-latency` | 曾加 4096 缓解 **Node** OOM，与本次 **esbuild** OOM 根因不同 |

## Goals / Non-Goals

**Goals:**

- `npm run dev:frontend` 在 Windows 8GB 典型环境稳定启动
- 配置源唯一：`vite.config.ts`
- 文档化排查步骤（关多余 Node、检查内存、重装依赖）

**Non-Goals:**

- 不降级 Vite / Vue / Tailwind 版本
- 不改为 WSL 强制要求
- 不修改生产 build 流程（除非必要且经验证）

## Decisions

### 1. 移除重复 vite.config.js

**选择**：从仓库删除 `frontend/vite.config.js`、`frontend/vite.config.d.ts`，加入 `.gitignore`。

**理由**：Vite 按扩展名优先级可能加载 `.js`；`.js` 为误提交编译产物，与 `.ts` 双源易漂移。

### 2. 调整 dev 脚本内存策略

**选择**：

```json
"dev": "node --max-old-space-size=2048 ./node_modules/vite/bin/vite.js --config vite.config.ts"
```

**理由**：OOM 在 esbuild；降低 Node 预留为 esbuild 留出物理内存。2048 对 Vite 5 + Vue 3 项目通常足够。

**备选**：完全去掉 `--max-old-space-size` — 若用户仍遇 Node heap OOM 可文档说明手动调大。

### 3. 显式 --config vite.config.ts

避免 Vite 在缺少 `.js` 后仍歧义解析。

### 4. .gitignore 补充

```
frontend/vite.config.js
frontend/vite.config.d.ts
frontend/tsconfig.tsbuildinfo
```

（`tsconfig.tsbuildinfo` 若已跟踪则一并清理）

### 5. 文档故障排查

README 增加：

- 确认仅一个 frontend dev 实例
- 任务管理器查看内存；关闭多余 Cursor/Node 进程
- `rm -rf node_modules && npm install` 重装 frontend 依赖
- 仍失败时临时设 `NODE_OPTIONS=--max-old-space-size=1536` 或去掉该选项对比

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 2048 不足导致 Node heap OOM | 文档说明可调至 3072；监控是否复现 |
| 删除 .js 后 CI 依赖该文件 | CI 应使用 `npm run dev`/`build`，仅 .ts |
| 极低内存机器仍失败 | 文档建议 ≥8GB RAM 或仅跑 frontend 不跑 `npm run dev` 全栈 |

## Migration Plan

1. 删产物 + 更新 gitignore + 改 dev 脚本
2. 本地验证 `npm run dev:frontend` 成功监听 5173
3. 更新 README
4. 无 DB/API 变更，零停机

## Open Questions

- （已决）是否保留 4096 — **否**，改为 2048 并显式 config 路径
