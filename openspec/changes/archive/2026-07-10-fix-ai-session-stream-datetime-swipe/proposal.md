## Why

AI 助手在会话生命周期、流式展示、时间格式与右滑删除交互上存在明显缺陷：同一次访问内多轮问答被拆成多个会话、SSE 打字机效果未生效、各页面时间展示不统一、上一轮 `overflow:hidden` 修复反而导致删除按钮不可见。需要在不改变核心 API 路径的前提下修正业务逻辑与前端体验。

## What Changes

- **AI 会话生命周期**：用户每次进入 `/ai` 路由时开启一个新会话（客户端预分配 sessionId）；同一会话内多轮问答复用该 sessionId，不再每条消息创建新会话；用户手动点「新对话」或删除当前会话后另开；历史会话保留在侧栏列表
- **会话标题**：后端在会话首条用户消息写入时，将 `ai_chat_sessions.title` 设为该消息前 5 个字符（不足 5 字取全部），替换默认「新对话」
- **流式打字机**：修复 Vite 代理 SSE 缓冲；前端在 token 批量到达时用逐字/逐帧渲染；`onDone` 不再一次性覆盖已流式展示的内容
- **全局时间格式**：新增 `formatDateTime` 工具，所有面向用户的时间展示统一为 `年/月/日 时:分:秒`（如 `2026/07/10 14:30:05`）
- **右滑删除**：撤销对 `.van-swipe-cell__wrapper` 的全局 `overflow:hidden`；改用 `right-width`、列表容器裁剪与 danger 按钮样式修复，确保未滑动无红线、滑动后删除按钮可见可点

## Capabilities

### New Capabilities

- `frontend-datetime-format`: 全局日期时间展示格式规范与工具函数

### Modified Capabilities

- `ai-chat-assistant`: 会话进入/复用规则、首条消息标题、流式打字机验收标准
- `frontend-mobile-ui`: `van-swipe-cell` 右滑删除视觉与交互规范（修订上一轮错误修复）

## Impact

- **backend/**：`prismaMessageHistory.ts` 或 `ensureSession` 链路 — 首条用户消息时更新 session title
- **frontend/**：`AiAssistantView.vue`、`aiStream.ts`、`vite.config.ts`（SSE 代理）、`utils/formatDateTime.ts`、各展示时间的 view、`index.css` / `STYLES.md`（swipe 样式回滚与重做）
- **database/**：无 schema 变更（复用 `ai_chat_sessions.title` 字段）
