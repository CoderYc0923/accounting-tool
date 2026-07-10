## Context

当前 `chatAgent`（LangChain ToolCallingAgent）负责对话编排：LLM 决定是否调用 `create_transaction` 或 SQL Tools。Parse Pipeline（`ai/parse/`）在 Tool 被调用后稳定，但对话层对记账陈述无强制短路；查账已有 `enforceSpendingQueryReply` SQL 兜底。

用户确认：**方案 1 Agent Kernel**、记账 **选择性 Preview（B）**、pending **T4（45min TTL + 取消 + 岔题提醒）**、目标 **全场景高稳定（C）**。

详见 `docs/superpowers/specs/2026-07-09-agent-kernel-design.md`。

## Goals / Non-Goals

**Goals:**

- 引入 `ai/kernel/`：Router → Executor → Gate → Composer
- 记账/查账高置信路径**不依赖 LLM 调 Tool**
- WriteActionGate 统一写操作：slot_fill / preview / executed
- ConversationState 跨轮槽位与 pending（T4）
- P1 交付 Record + Query Executor；P2 删改/预算/类目；P3 Planner

**Non-Goals:**

- LangGraph 全图替换
- 多笔 pending 队列
- P1 前端确认按钮（可文字确认；P2 再做 UI）
- 用户 Profile「总是确认」（P3 可选）

## Decisions

### D1：Agent Kernel 分层（方案 1）

**选择：** Router / Executor / Gate / Composer 独立模块，`kernel.chatTurn()` 为对话唯一入口。

**备选：** 继续增强 chatAgent（方案 3）— 拒绝，耦合过高。

**备选：** LangGraph FSM（方案 2）— 拒绝，引入成本大且与 AgentExecutor 重复。

### D2：记账 Preview — 策略 B

| 条件 | 动作 |
|------|------|
| amount ≤ 0 | slot_fill |
| matchSource = default_leaf | preview |
| confidence = medium | preview |
| 删改类 | 始终 preview |
| 其余高置信 | 直接 INSERT |

**备选 A（始终 preview）：** 摩擦过高，拒绝为默认。

### D3：Pending — 策略 T4

- TTL：`aiPendingTtlMinutes` 默认 45
- 过期确认 → 提示重新描述
- 新记账 + 有 pending → 先提醒，不覆盖
- 查账/闲聊 → 执行 + 末尾提醒 pending
- 单 session 仅保留最新 pending

### D4：Session 存储

`ai_chat_sessions.context_json`（JSON，P2 migration）存 `ConversationState`。

**备选：** 内存 Map — 拒绝，无法跨请求/重启。

### D5：LLM 角色降级

- **不决定**是否落库
- GeneralExecutor：仅 `general` / low confidence 降级
- ResponseComposer：组织 reply（可 LLM 或模板）

### D6：文件布局

```
backend/src/ai/kernel/
├── chatTurn.ts
├── router/intentRouter.ts, detectors/*
├── executors/recordExecutor.ts, queryExecutor.ts, ...
├── gates/writeActionGate.ts, readActionGate.ts
├── session/conversationState.ts
└── composer/responseComposer.ts
```

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| P1 与 chatAgent 双路径并存 | GeneralExecutor 明确边界；feature flag 可选 |
| 高置信仍静默记错 | 测试矩阵 + default_leaf 走 preview |
| pending 过期用户困惑 | 明确文案 + P2 前端按钮 |
| context_json migration | P1 可无 DB 字段（内存/session 表 TEXT 后续加） |

## Migration Plan

1. **P1**：实现 kernel + Record/Query Executor；orchestrator 切换；保留 chatAgent 降级
2. **P2**：context_json + Confirm/Destructive Executors + Gate 全量
3. **P3**：Planner + Composer 统一 + 前端 pending UI
4. **Rollback**：orchestrator 切回 `runChatAgent` 单路径（环境变量 `AI_USE_KERNEL=false`）

## Open Questions

- P1 是否必须 DB migration，或先用 session 内存缓存 pending（建议 P2 再加字段）
- ResponseComposer P1 纯模板 vs 轻量 LLM 润色（建议 P1 模板保证稳定）
