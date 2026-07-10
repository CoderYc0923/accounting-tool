## Context

### 用户误解澄清

RSA 密码传输加密（`passwordCryptoService`）**不会**导致全局日志乱码。乱码出现是因为：

1. 后端结构化日志改造后，启动/依赖日志使用了**中文**消息（如 `RSA 密钥已加载`、`服务器已启动`）
2. Windows PowerShell / Cursor 终端默认代码页常为 GBK（CP936）
3. Pino 开发配置使用 **worker transport** 运行 `pino-pretty`，输出线程与主进程控制台编码不一致

RSA 相关日志只是**恰好含中文**的第一条输出，并非 RSA 逻辑破坏了编码。

### 上一修复为何无效

| 措施 | 问题 |
|------|------|
| `dev-backend.mjs` 中 `chcp 65001` | 仅作用于 wrapper 进程，**不继承**到 `npm → tsx` 子进程 |
| `consoleEncoding.ts` 在 `index.ts` 首行 import | ES 模块依赖图可能导致 `logger.ts` 在编码初始化前被其他模块间接加载 |
| `setDefaultEncoding('utf8')` | 只影响 Node 字符串解码，**不改变** Windows 控制台输出代码页 |
| 关闭 `colorize` | 解决 ANSI `[39m` 残留，**不解决** UTF-8/GBK Mojibake |

### 验证结论（本地 Windows 实测）

- `pino` + worker `transport: pino-pretty` → 中文乱码（与用户现象一致）
- `pino` + 主进程 `pinoPretty()` 同步 stream + 同进程 `chcp 65001` → 中文正确

## Goals / Non-Goals

**Goals:**

- `npm run dev:backend` 在 Windows 终端正确显示 `RSA 密钥已加载`、`服务器已启动`
- 零额外用户配置（不要求手动 `chcp`）
- 生产环境 JSON 日志路径不变

**Non-Goals:**

- 修改 RSA、JWT、业务 API
- 将所有日志改为英文
- 引入 native 模块调用 Win32 API

## Decisions

### 1. 开发环境改用主进程 sync pretty stream

```typescript
import pinoPretty from 'pino-pretty';

const prettyStream = pinoPretty({
  colorize: useColor,
  translateTime: 'SYS:standard',
  ignore: 'pid,hostname',
});

export const logger = pino({ level, redact }, prettyStream);
```

**理由**：主进程写 stdout，与同进程 `chcp 65001` 生效范围一致。

**备选**：保留 worker transport 仅在非 Windows 使用 — 增加分支复杂度，收益有限；统一 sync stream 更简单。

### 2. 编码初始化移入 `logger.ts` 首行

```typescript
import './consoleEncoding.js';
```

**理由**：无论从何路径 import logger，编码必先初始化。

### 3. 删除 `scripts/dev-backend.mjs`

恢复 `package.json`：

```json
"dev:backend": "npm run dev --prefix backend"
```

**理由**：wrapper 的 `chcp` 对子进程无效，且增加一层 spawn 复杂度。

### 4. 保留 `LOG_COLOR` 与 Windows 默认无色

与上一变更一致，避免 ANSI 在 GBK 终端泄露。

## Risks / Trade-offs

- **[Risk] sync pretty 略慢于 worker** → 开发环境可接受；生产仍用 JSON 无 pretty
- **[Risk] 极少数终端仍乱码** → README 保留 `chcp 65001` / Windows Terminal 备选说明

## Migration Plan

1. 改 `logger.ts`、`consoleEncoding.ts`
2. 删 `dev-backend.mjs`，恢复 `package.json` 脚本
3. Windows 执行 `npm run dev:backend` 验证
4. 无需 DB 迁移

## Open Questions

- 无
