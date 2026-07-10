## Context

后端开发环境使用 `pino` + `pino-pretty`（`backend/src/utils/logger.ts`），日志消息含中文（如 `RSA 密钥已加载`、`服务器已启动`）。在 Windows PowerShell / Cursor 集成终端下，用户反馈日志出现 UTF-8 被按 GBK 解码的乱码，以及 pino-pretty `colorize: true` 产生的 ANSI 转义码残留（`[39m`）。

当前 `logger.ts` 在非 production 时固定启用 `colorize: true`，且应用启动未对 Windows 控制台编码做任何处理。Linux/macOS 终端通常默认 UTF-8，问题主要影响 Windows 开发者。

## Goals / Non-Goals

**Goals:**

- Windows 开发终端下中文日志正确显示，无 Mojibake
- 消除或避免 ANSI 转义码以明文形式出现在日志行尾
- 不改变生产环境 JSON 日志行为
- 尽量零配置：开发者直接 `npm run dev:backend` 即可

**Non-Goals:**

- 改造为写文件日志或接入外部日志平台
- 强制用户更换终端（仍可在 README 提供可选建议）
- 修改日志业务语义或敏感信息脱敏规则

## Decisions

### 1. 应用启动时初始化 Windows 控制台 UTF-8

在 `backend/src/index.ts`（或独立 `backend/src/utils/consoleEncoding.ts`）最早期执行：

- 当 `process.platform === 'win32'` 时，尝试将 stdout/stderr 设为 UTF-8
- Node 20+ 可使用 `process.stdout.setDefaultEncoding('utf8')`；若可用，调用 Windows 相关 API 或通过子进程执行 `chcp 65001` 作为兜底

**理由**：从 Node 进程侧统一处理，不依赖用户手动 `chcp 65001`。

**备选**：仅在 npm script 里写 `chcp 65001` — 更简单但仅 Windows 有效，且 Cursor 任务终端行为不一致；采用「代码 + 脚本」双层更稳。

### 2. pino-pretty 在 Windows 默认关闭 colorize

修改 `backend/src/utils/logger.ts`：

```typescript
const useColor =
  process.stdout.isTTY &&
  process.env.NO_COLOR === undefined &&
  process.platform !== 'win32';

// pino-pretty options: colorize: useColor
```

可通过环境变量 `LOG_COLOR=true` 显式开启（供 Windows Terminal 等支持 ANSI 的用户）。

**理由**：`[39m` 残留与 colorize 在 GBK 代码页下与 UTF-8 字节冲突高度相关；Windows 上默认无色更安全。

**备选**：引入 `supports-color` 包 — 更精确但增加依赖；首选用内置 `platform` 判断，必要时再升级。

### 3. dev 脚本增加跨平台 UTF-8 包装（可选增强）

根目录 `package.json` 的 `dev:backend` 在 Windows 使用 `chcp 65001 >nul 2>&1 &` 前缀，或使用小型 Node 启动脚本 `scripts/dev-backend.mjs` 先设编码再 `spawn tsx watch`。

**理由**：双重保障，覆盖 VS Code/Cursor 任务终端未继承代码页的情况。

### 4. 文档补充

README「后端日志」增加 Windows 小节：说明已内置修复；若仍乱码可检查终端「UTF-8」设置或执行 `chcp 65001`。

## Risks / Trade-offs

- **[Risk] 部分旧版 PowerShell 仍偶发乱码** → Mitigation：README 提供手动 `chcp 65001` 与 Windows Terminal 建议
- **[Risk] Windows 上关闭 colorize 降低可读性** → Mitigation：提供 `LOG_COLOR=true`  opt-in
- **[Risk] `chcp` 在 npm script 中污染用户全局 shell** → Mitigation：仅在子进程 / 单次命令前缀使用，不写入 profile

## Migration Plan

1. 修改 `logger.ts` 与启动入口
2. 本地 Windows 验证：`npm run dev:backend` 输出 `RSA 密钥已加载` 无乱码、无 `[39m`
3. 无需数据库迁移；生产 `NODE_ENV=production` 路径无 pino-pretty，不受影响
4. 回滚：还原 `logger.ts` 与脚本即可

## Open Questions

- 是否需要在 CI（Windows runner）增加冒烟测试验证日志编码 — 暂不作为本变更阻塞项
