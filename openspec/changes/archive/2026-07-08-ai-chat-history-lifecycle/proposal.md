## Why

AI 对话历史当前全量写入 MySQL，并在 Agent 调用时全量读入上下文；会话消息 API 亦一次返回全部记录。随着用户与会话增长，将导致 Token 成本上升、查询变慢、存储膨胀。需要在保持多轮对话体验的前提下，引入 Memory 窗口、消息分页与自动保留策略，与业界常见做法对齐。

## What Changes

- **Memory 窗口**：LangChain Memory 仅注入最近 N 条消息（默认 20）给 LLM；DB 仍持久化全量消息供 UI 展示
- **消息分页 API**：`GET /api/ai/chat/sessions/:id/messages` 支持 `page` / `pageSize`，响应含 `total`、`page`、`pageSize`、`data`（与项目现有分页约定一致）
- **会话列表分页**（可选增强）：`GET /api/ai/chat/sessions` 同样支持分页，避免单用户会话过多时一次拉取 50 条硬上限
- **保留策略**：超过保留期（默认 90 天）且长期未更新的会话及其消息自动删除；保留天数可通过环境变量配置
- **清理任务**：提供可调度脚本（如 `npm run ai:cleanup-sessions`），适合 cron / Docker 定时任务
- **前端适配**：AI 助手页按页加载历史消息，支持向上滚动加载更早消息

## Capabilities

### New Capabilities

- `ai-chat-history-retention`: AI 对话历史的 Memory 窗口、保留期配置与自动清理策略

### Modified Capabilities

- `ai-chat-assistant`: 扩展会话/消息 API 分页行为及前端历史消息加载方式

## Impact

- **backend/**：`prismaMessageHistory.ts`、`chatAgent.ts`（及流式 orchestrator 若共用 Memory）、`routes/ai.ts`、Zod schema、新增 cleanup 脚本、`config/env.ts`（保留期与窗口配置）
- **frontend/**：`AiAssistantView.vue`、`frontend/src/api/index.ts`（messages 分页参数与响应类型）
- **database/**：无需新表；现有 `ai_chat_sessions` / `ai_chat_messages` 索引已支持按 session + created_at 查询
- **deploy/**：生产环境可选配置 cron 或 compose 定时任务执行清理脚本
