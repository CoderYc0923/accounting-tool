## Why

AI 助手对话落账仍依赖 LLM 是否调用 `create_transaction`，导致「发工资 5000」等陈述句落库不稳定；查账已有 SQL 强制兜底，但记账无对称机制。用户要求全场景高稳定：只读自动执行，写操作经 Gate（缺字段追问、歧义 preview、确认后落库）。需在 LLM 编排之外引入 **Agent Kernel**（Router → Executor → Gate → Composer），实现确定性意图识别与落库。

## What Changes

- 新增 `backend/src/ai/kernel/`：IntentRouter、Executor 族、WriteActionGate / ReadActionGate、ConversationState、ResponseComposer
- `orchestrator.orchestrateChat` 改走 `kernel.chatTurn()`；原 `chatAgent` 降级为 GeneralExecutor
- **RecordExecutor**：规则识别记账陈述 → Parse Pipeline → Gate（策略 B：高置信直接落库，歧义 preview）→ INSERT
- **QueryExecutor**：复用查账意图 + SQL 聚合（与现有 enforce 逻辑合并）
- **ConversationState**：`ai_chat_sessions.context_json` 存槽位与 pending（策略 T4：45min TTL、取消、岔题提醒）
- P2：ConfirmExecutor、Destructive/Budget/Category Executor；P3：LLM Planner 多意图
- 扩展 `messageIntent` 收入动词（发了/到账/发工资等）
- 单元测试 + 场景矩阵 E2E

## Capabilities

### New Capabilities

- `ai-agent-kernel`：对话内核 Router / Executor / Gate / Session / Composer 行为规格

### Modified Capabilities

- `ai-agent-platform`：chat 入口经 Kernel；LLM 不再单独决定落库；补充 RecordExecutor 与 Gate 场景
- `ai-chat-assistant`：记账强制短路、pending 确认流、T4 超时策略
- `ai-conversational-actions`：preview / slot_fill / expired pending 的 actionResults 契约

## Impact

- **backend/**：`ai/kernel/*` 新增；`orchestrator.ts`、`chatAgent.ts` 重构；`messageIntent.ts` 扩展；`config/env.ts` 增加 `aiPendingTtlMinutes`
- **database/**：`ai_chat_sessions` 新增 `context_json` JSON 字段（P2 migration）
- **frontend/**：P2 可选 pending 确认 UI（actionResults preview 卡片）；P1 API 契约不变
- **docs/**：`ARCHITECTURE.md`、`docs/superpowers/specs/2026-07-09-agent-kernel-design.md`
