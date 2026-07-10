# AI 对话历史生命周期管理

| 字段 | 值 |
|------|-----|
| **变更 ID** | `ai-chat-history-lifecycle` |
| **归档日期** | 2026-07-08 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `ai-chat-assistant`、`ai-chat-history-retention` |

## 背景

AI 对话历史此前全量写入数据库，Agent 每次调用也全量读入上下文，消息 API 一次返回全部记录。随着用户与会话增多，会导致 Token 成本上升、查询变慢、存储膨胀。需要在保持多轮对话体验的前提下，引入 Memory 窗口、消息分页与自动保留策略。

## 变更内容

- Agent 上下文仅注入最近 20 条消息（可配置），数据库仍持久化全量
- 会话与消息列表 API 支持分页，响应格式与项目统一
- 超过 90 天未更新的会话自动清理（可配置，0 表示禁用）
- 提供 `npm run ai:cleanup-sessions` 脚本，适合 cron 定时调度
- AI 助手页首屏展示最新消息，向上滚动加载更早历史

## 交付物

- `AI_CHAT_MEMORY_WINDOW` / `AI_CHAT_RETENTION_DAYS` 环境变量
- `getRecentMessages()` Memory 滑动窗口
- 分页 API：`GET /api/ai/chat/sessions`、`GET .../messages`
- 清理脚本 `cleanupAiChatSessions.ts`
- 前端 `AiAssistantView` 分页加载与侧栏「加载更多」

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | env、Memory、AI 路由、cleanup 脚本 |
| frontend/ | aiApi 分页类型、AiAssistantView |
| database/ | 无新表，沿用现有索引 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-08-ai-chat-history-lifecycle/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-08-ai-chat-history-lifecycle/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-08-ai-chat-history-lifecycle/tasks.md) |
