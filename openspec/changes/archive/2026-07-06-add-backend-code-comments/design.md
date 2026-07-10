## Context

当前 backend 仅 `db.ts` 等极少数位置有注释。用户正在调试登录性能、日志等问题，需要快速定位：

```
Client → Vite proxy → Express
  → requestLogger → cors → json
  → /api/auth → authMiddleware? → route handler
  → passwordCryptoService / prisma / bcrypt
  → response
```

## Goals / Non-Goals

**Goals:**

- 读任一核心文件即可理解模块职责与在链路中的位置
- 安全相关（RSA、JWT、bcrypt）有清晰说明
- 后续变更自动带上注释（Cursor rule）

**Non-Goals:**

- JSDoc 覆盖每个参数
- 英文注释（用户使用中文阅读）
- 自动生成 API 文档（OpenAPI）

## Decisions

### 1. 注释语言与风格

- **语言**：简体中文
- **文件头**：2–4 行模块说明（职责、被谁调用）
- **函数/路由**：说明业务意图、输入输出、错误码；安全步骤单独标注
- **禁止**：`// 获取用户` 这类复述代码；大段注释掩盖坏命名

示例：

```typescript
/**
 * POST /api/auth/login
 * 流程：RSA 解密 encryptedPassword → 查用户 → bcrypt 比对 → 签发 JWT → 返回 profile
 */
```

### 2. 注释优先级（分批）

| 优先级 | 目录 | 原因 |
|--------|------|------|
| P0 | `index.ts`, `middleware/`, `routes/auth.ts`, `services/passwordCryptoService.ts` | 启动与安全主链路 |
| P1 | 其余 `routes/`, `config/`, `utils/` | API 与基础设施 |
| P2 | `services/aiService.ts`, `scripts/` | 业务扩展与工具 |

### 3. 持久化规范

- `backend/COMMENTS.md`：注释规范摘要（可选，与 rule 二选一或并存）
- `.cursor/rules/backend-comments.mdc`：`globs: backend/**/*.ts`，要求新改代码带模块/非显然逻辑注释

### 4. README 导读

增加「后端代码怎么读」：目录表 + 登录请求时序（文字或 mermaid）。

## Risks / Trade-offs

- **[Risk] 注释与代码不同步** → 改逻辑时 tasks 要求同步更新注释；rule 提醒
- **[Trade-off] diff 变大** → 分批 PR/任务，按目录提交

## Migration Plan

1. 写规范 + Cursor rule
2. P0 文件注释
3. P1/P2 分批
4. README 导读

## Open Questions

- 是否在 `openspec` 的 context 中引用 COMMENTS.md — 可选，tasks 中体现
