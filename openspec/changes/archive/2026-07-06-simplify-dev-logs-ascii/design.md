## Context

| 尝试 | 用户看到 | 原因 |
|------|---------|------|
| UTF-8 + chcp | `RSA 瀵嗛挜宸插姞杞?` | UTF-8 字节被 GBK 终端误读 |
| GBK 转码 | `RSA ԿѼ` | dev.mjs 先 chcp 65001 后仍 GBK 转码，UTF-8 终端误读 GBK 字节 |

**结论**：终端编码不可可靠检测，转码只会「猜错方向」。ASCII 英文日志在所有代码页下均正确显示。

## Goals / Non-Goals

**Goals:**

- `npm run dev:backend` 任意终端下日志可读
- 删除编码相关 hack，恢复简单 dev 启动
- 保留 Pino 结构化日志、sync pretty、脱敏等已有能力

**Non-Goals:**

- 继续折腾 GBK/UTF-8 转码
- 修改 HTTP API 响应中文（仅改 stdout 日志文案）

## Decisions

### 1. 日志消息改英文

| 原中文 | 新英文 |
|--------|--------|
| RSA 密钥已加载 | RSA key loaded |
| RSA 私钥未配置或无效 | RSA private key not configured or invalid |
| 服务器已启动 | Server started |
| 启动失败 | Failed to start |
| 系统类目初始化完成 | System categories initialized |

### 2. 删除编码层

- 删除 `consoleStream.ts`、`dev.mjs`
- `logger.ts`：`destination: process.stdout`，移除 `consoleStream` / `consoleEncoding` import
- 删除 `consoleEncoding.ts`（无存在必要）

### 3. dev 脚本恢复

```json
"dev": "tsx watch src/index.ts"
```

## Risks / Trade-offs

- **[Trade-off] 日志非中文** → 仅少量启动/依赖消息，可接受；API 与前端 UI 仍中文

## Migration Plan

1. 改日志文案 + 删文件 + 恢复 package.json
2. `npm run dev:backend` 验证
3. 归档前三轮 encoding 相关变更（可选）

## Open Questions

- 无
