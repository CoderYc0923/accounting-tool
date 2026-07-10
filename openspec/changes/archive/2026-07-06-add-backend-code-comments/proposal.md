## Why

后端 `backend/src/` 约 20+ 个 TypeScript 文件几乎无中文注释，新手难以理解请求链路（中间件 → 路由 → 服务 → 数据库）、RSA/bcrypt 安全流程及 Prisma 用法。用户希望**现有代码与未来生成代码**均带注释，降低阅读与维护门槛。

## What Changes

- 制定后端注释规范（中文、解释「为什么」与业务流程，避免复述代码）
- 为 `backend/src/` 核心模块分批补充注释：`index.ts`、middleware、routes、services、config、utils
- 新增 `.cursor/rules/backend-comments.mdc`（或项目约定文档），要求后续 AI/人工改动 backend 时遵循注释规范
- 在 README 增加「阅读后端代码」指引（目录职责 + 请求生命周期示意）
- **Non-Goals**：不为每一行 trivial 代码加注释；不注释 frontend；不改变 API 行为

## Capabilities

### New Capabilities

- `backend-code-documentation`：定义后端注释范围、语言、风格及后续代码 MUST 遵循的文档要求

### Modified Capabilities

- （无）

## Impact

- **backend/**：`src/**/*.ts` 注释补充；可选 `backend/COMMENTS.md` 规范摘要
- **`.cursor/rules/`**：新增 backend 注释规则（影响后续生成代码）
- **README.md**：后端代码导读小节
- **frontend/**、**database/**：无变更
