# Agent Memory Context Pipeline — 设计

> 日期：2026-07-10  
> 变更：`agent-memory-context-pipeline`  
> 状态：已批准（用户确认 TOPIC_TTL=45min、摘要策略=超20条滚动）

## 已确认参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `AI_TOPIC_TTL_MINUTES` | 45 | 与 `AI_PENDING_TTL_MINUTES` 一致 |
| `AI_CHAT_MEMORY_WINDOW` | 20 | 近期原文窗口（已有） |
| 滚动摘要 | 消息数 > 20 | `context_json.rollingSummary` 异步更新 |

## 目标 Pipeline

```
用户输入
  → Memory（ResolvedContext）
  → Intent（routeIntentWithContext）
  → Execute（确定性 Executor / chatAgent 降级）
  → Output（compose + clarify）
  → Persist（messages + lastTopic + summary）
```

## 目录结构

见 OpenSpec `openspec/changes/agent-memory-context-pipeline/design.md` § D1。

核心原则：

- 每阶段 `index.ts` 单一入口
- 阶段间仅通过 `pipeline/types.ts` 通信
- `kernel/` 作为 Execute 插件，渐进迁移
- RAG 仅在 `chatAgentAdapter` 内按需，不进 Memory 主路径

## 关键类型

### context_json 扩展

```ts
lastTopic?: { intent, period?, category?, updatedAt }
rollingSummary?: string
rollingSummaryUpTo?: string
```

### ResolvedContext（Memory 输出）

```ts
{ sessionId, entry, lastTopic, isFollowUp, isAmbiguous, topicExpired,
  recentMessages, rollingSummary? }
```

## 解析链

规则 → 指代+TTL → 近几条历史重建 →（P3 可选 LLM JSON）→ 一次澄清

## 分期

- **P1**：Memory + lastTopic + spending_detail + 澄清 + topicTracker
- **P2**：完整 Pipeline 编排 + rollingSummary
- **P3**：contextParseAdapter、性能优化

## 回滚

- `AI_USE_PIPELINE=false` → 旧 `kernel/chatTurn`
- `AI_USE_KERNEL=false` → 全量 chatAgent
