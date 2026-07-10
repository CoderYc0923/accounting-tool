# AI 会话生命周期与前端体验修复

| 字段 | 值 |
|------|-----|
| **变更 ID** | `fix-ai-session-stream-datetime-swipe` |
| **归档日期** | 2026-07-10 |
| **状态** | 已实现 |
| **相关 Spec** | `ai-chat-assistant`、`frontend-datetime-format`、`frontend-mobile-ui` |

## 背景

AI 助手存在同页多轮问答被拆成多个会话、流式回复无打字机效果、时间展示格式不统一、右滑删除按钮不可见等问题，需在不大改 API 的前提下修正会话逻辑与前端交互体验。

## 变更内容

- 进入 `/ai` 时创建新会话，同页多轮复用同一 `sessionId`；首条用户消息前 5 字作为会话标题
- SSE 流式 + typewriter 逐字渲染，Vite 代理禁用缓冲
- 全局 `formatDateTime` 统一 `YYYY/MM/DD HH:mm:ss`
- 修复 `van-swipe-cell`：回滚 wrapper overflow，使用 `right-width` 与 danger 按钮样式

## 交付物

- 后端 `prismaMessageHistory` 首条 user 消息更新 session title
- 前端 `AiAssistantView` 会话生命周期、`useTypewriter`、`formatDateTime`
- `vite.config.ts` SSE 代理、`index.css` swipe 样式修复

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | 会话标题写入逻辑 |
| frontend/ | AI 助手、时间格式、右滑删除、Vite 代理 |
| database/ | 无 schema 变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-10-fix-ai-session-stream-datetime-swipe/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-10-fix-ai-session-stream-datetime-swipe/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-10-fix-ai-session-stream-datetime-swipe/tasks.md) |
