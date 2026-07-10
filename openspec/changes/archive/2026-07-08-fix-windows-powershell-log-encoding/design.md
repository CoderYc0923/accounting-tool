## Context

### 为何 Agent 验证通过、用户仍乱码

| 维度 | Agent 验证 | 用户实际 |
|------|-----------|---------|
| 启动方式 | 单次 `npx tsx script.ts` | `npm run dev:backend` → `tsx watch` |
| 终端 | Agent shell（编码上下文不同） | Cursor 集成 PowerShell（默认 CP936） |
| 现象 | 中文正确 | `RSA 瀵嗛挜宸插姞杞?`（UTF-8 字节按 GBK 显示） |

**结论**：Node 输出的 UTF-8 字节是正确的；乱码是 **终端解码方式** 问题，与 RSA 加解密无关。`RSA 密钥已加载` 只是第一条含中文的日志。

### 前两轮修复的局限

1. **`chcp 65001` 在 Node 内 `execSync`**：对 PowerShell 宿主不一定生效
2. **主进程 sync pretty**：解决了 worker 线程问题，但未解决 CP936 终端解码
3. **根目录 wrapper 脚本**：`chcp` 在父进程，对 npm 子链路无效

## Goals / Non-Goals

**Goals:**

- PowerShell + `npm run dev:backend` 下显示 `RSA 密钥已加载`
- UTF-8 终端（65001 / Windows Terminal）仍正常
- 生产 JSON 日志不受影响

**Non-Goals:**

- 修改 RSA、JWT、数据库
- 强制日志改英文（作为最后手段，本变更优先转码）

## Decisions

### 1. Windows CP936 自动 GBK 转码 stream

```
pino → pinoPretty → Transform(utf8→gbk if CP936) → stdout
```

- 启动时执行 `chcp` 读取当前代码页（936 / 65001）
- **65001**：直通 stdout（UTF-8）
- **936**：用 `iconv-lite` 将 pretty 输出转为 GBK 再写入

**理由**：适配中国 Windows 默认 CP936 PowerShell，无需用户改系统设置。

**备选**：仅文档要求 `chcp 65001` — 已证明用户仍会踩坑。

### 2. dev 脚本内联 chcp（backend/package.json）

```json
"dev": "chcp 65001 >nul 2>&1 && tsx watch src/index.ts"
```

**理由**：在 **同一 cmd 会话** 内、tsx 启动前设置 UTF-8；对走 cmd 的 npm 脚本有效。与 GBK 转码形成双保险。

### 3. 新增依赖 iconv-lite

轻量、纯 JS，仅 backend dev 路径使用（生产 JSON 不经过 pretty stream）。

## Risks / Trade-offs

- **[Risk] 误判代码页** → 解析 `chcp` 输出，65001 时不转码
- **[Risk] iconv-lite 增加依赖** → 仅 backend，体积小
- **[Risk] GBK 无法表示的字符** → 日志文案均为常用中文，可接受

## Migration Plan

1. 实现 consoleStream + 更新 logger
2. 改 backend dev 脚本
3. 用户在 PowerShell 执行 `npm run dev:backend` 验证
4. 无需 DB 迁移

## Open Questions

- 无
