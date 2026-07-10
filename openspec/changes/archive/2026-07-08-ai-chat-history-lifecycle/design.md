## Context

AI 助手已在 `ai_chat_sessions` / `ai_chat_messages` 持久化全量对话，并通过 `PrismaChatMessageHistory.getMessages()` 无限制读入 Agent 上下文。消息列表 API 亦一次返回全部记录。随着用户增长，存在 Token 膨胀、查询变慢、存储占用上升三类问题。

现有索引 `idx_ai_messages_session (session_id, created_at)` 已支持按会话时间序分页，无需新增表或迁移。

## Goals / Non-Goals

**Goals:**

- Agent 上下文仅使用最近 N 条消息（默认 20，可配置）
- 消息与会话列表 API 遵循项目既有分页约定（`page` / `pageSize` / `total` / `data`）
- 前端 AI 助手页首屏展示最新消息，向上滚动加载更早历史
- 超保留期（默认 90 天）未更新会话自动清理，提供独立脚本供 cron 调度
- 配置项通过 `env.ts` 集中管理，开发环境有合理默认值

**Non-Goals:**

- 消息摘要压缩（Summarize 老消息后删原文）
- 冷存储归档至对象存储（S3/OSS）
- 向量库存储聊天历史
- 实时 WebSocket 推送历史分页

## Decisions

### 1. Memory 窗口：读路径分离，写路径不变

**选择**：`getMessages()` 增加可选 `limit`；新增 `getRecentMessages(limit)` 专供 Agent；`addMessages()` 仍写入全量。

**理由**：UI 需要完整历史（分页拉取），LLM 只需滑动窗口。写全量、读分场景是业界常见模式。

**实现**：

```typescript
// prismaMessageHistory.ts
async getRecentMessages(limit: number): Promise<BaseMessage[]> {
  const rows = await prisma.ai_chat_messages.findMany({
    where: { session_id: this.sessionId },
    orderBy: { created_at: 'desc' },
    take: limit,
    select: { role: true, content: true },
  });
  return rows.reverse().map(...); // 还原时间正序供 LangChain
}
```

`chatAgent.ts` 改为 `history.getRecentMessages(env.aiChatMemoryWindow)`。

**备选**：LangChain `BufferWindowMemory` 包装 — 仍会先读全量再截断，无法解决 DB 读取成本，弃用。

### 2. 分页 API 响应格式

**选择**：与 `api-performance` spec 一致，**BREAKING** 将 `GET .../messages` 从裸数组改为：

```json
{ "total": 120, "page": 4, "pageSize": 30, "data": [...] }
```

**默认**：`page=1`，`pageSize=30`，`pageSize` 最大 100。

**会话列表** `GET /api/ai/chat/sessions` 同样改为分页结构，移除硬编码 `take: 50`。

**文件**：`backend/src/routes/ai.ts`、`backend/src/schemas/ai.ts`（或 common 分页 schema 复用）。

### 3. 前端首屏加载策略

**选择**：两步加载（可并行优化为一次若后端支持 `page=last`，首版保持简单）：

1. `GET messages?sessionId&pageSize=30` → 得到 `total`
2. `page = Math.max(1, Math.ceil(total / pageSize))` → 拉取最后一页（最新消息）

向上滚动至顶部时 `page -= 1`  prepend 更早消息。

**文件**：`frontend/src/views/AiAssistantView.vue`、`frontend/src/api/index.ts`。

### 4. 保留策略与清理任务

**选择**：按 `ai_chat_sessions.updated_at` 判断活跃度，删除 `updated_at < NOW() - retentionDays` 的会话；`ON DELETE CASCADE` 自动清理 messages。

**配置**：

| 变量 | 默认 | 说明 |
|------|------|------|
| `AI_CHAT_MEMORY_WINDOW` | `20` | Agent 上下文条数 |
| `AI_CHAT_RETENTION_DAYS` | `90` | 会话保留天数，`0` 表示禁用自动清理 |

**脚本**：`backend/src/scripts/cleanupAiChatSessions.ts`，npm script `ai:cleanup-sessions`。

**调度**：生产 `docker-compose.prod.yml` 注释示例 cron；不在 API 进程内跑定时器（避免多实例重复执行）。

**备选**：按 `created_at` — 用户长期打开同一会话但不发消息会误删，故用 `updated_at`。

### 5. 环境变量注册

在 `backend/src/config/env.ts` 增加上述两项，`z.coerce.number()` 校验，`retentionDays >= 0`，`memoryWindow >= 1`。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| Memory 窗口导致长对话「遗忘」早期上下文 | 默认 20 条覆盖多数追问；RAG/SQL Tools 可补事实数据 |
| 分页 API 破坏现有前端 | 同变更内同步改 `AiAssistantView` 与 `aiApi` |
| 清理脚本误删活跃会话 | 以 `updated_at` 为准；保留天数可配置；脚本日志输出删除计数 |
| 清理任务未部署导致存储持续增长 | README / deploy 文档注明 cron；脚本幂等可手动执行 |

## Migration Plan

1. 部署后端（含 env 默认值，行为向后兼容除 messages API 响应格式）
2. 同步部署前端（依赖新分页结构）
3. 生产配置 cron：`0 3 * * * cd backend && npm run ai:cleanup-sessions`
4. 回滚：还原前后端；已删会话不可恢复（首版不备份）

## Open Questions

- 是否在首版为 messages API 增加 `page=last` 快捷参数以减少一次往返 — 可选优化，tasks 中标记为 nice-to-have
