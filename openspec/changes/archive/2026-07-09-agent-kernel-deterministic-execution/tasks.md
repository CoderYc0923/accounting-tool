## 1. Kernel 骨架（P1）

- [x] 1.1 `backend/src/ai/kernel/` 目录：`types.ts`、`chatTurn.ts`、Router/Executor/Gate/Composer 接口
- [x] 1.2 `intentRouter.ts` + detectors：`recordDetector`、`spendingQueryDetector`、`confirmDetector`、`rejectDetector`
- [x] 1.3 扩展 `messageIntent.ts`：收入动词（发了/到账/发工资/收到等）
- [x] 1.4 `config/env.ts` 增加 `aiPendingTtlMinutes`（默认 45）、`aiUseKernel`（默认 true）

## 2. Executors 与 Gate（P1）

- [x] 2.1 `writeActionGate.ts`：策略 B（default_leaf/medium→preview，高置信→executed）
- [x] 2.2 `readActionGate.ts`：只读自动放行
- [x] 2.3 `recordExecutor.ts`：Parse Pipeline + createTransaction service
- [x] 2.4 `queryExecutor.ts`：合并 spendingQueryIntent + fetchMonthlySpendingSummary
- [x] 2.5 `responseComposer.ts`：模板回复（落库/preview/slot/查账摘要）
- [x] 2.6 `generalExecutor.ts`：降级调用原 `runChatAgent`

## 3. Session 与 Pending（P1 内存 / P2 DB）

- [x] 3.1 `conversationState.ts`：load/save、pending TTL 检查、T4 规则（过期/取消/岔题提醒/新账先问）
- [x] 3.2 P1：session 级 state 暂存方案（内存 Map + sessionId）
- [x] 3.3 P2：`ai_chat_sessions.context_json` migration + schema.sql + prisma

## 4. 接入与迁移（P1）

- [x] 4.1 `orchestrator.orchestrateChat` → `kernel.chatTurn`（`aiUseKernel` 开关可回退 chatAgent）
- [x] 4.2 查账经 QueryExecutor；GeneralExecutor 保留 chatAgent enforce 兜底
- [x] 4.3 `ARCHITECTURE.md` §7 补充 Agent Kernel 与 B/T4 策略

## 5. P2 — Confirm 与破坏性写操作

- [x] 5.1 `confirmExecutor.ts` / `rejectExecutor.ts`（合并于 confirmExecutor.ts）
- [x] 5.2 `destructiveExecutor.ts`、`budgetExecutor.ts`、`categoryExecutor.ts` + Gate preview
- [x] 5.3 前端 `AiAssistantView`：preview 确认/取消按钮（actionResults awaiting_confirmation）

## 6. P3 — Planner 与增强

- [x] 6.1 低置信 multi-intent LLM Planner（仅拆句，执行仍过 Gate）
- [x] 6.2 ResponseComposer LLM 润色（可选，模板 fallback）
- [x] 6.3 用户 Profile「记账总是确认」（可选）

## 7. 测试与验收

- [x] 7.1 `writeActionGate.test.ts`：B 策略边界（default_leaf preview、leaf_keyword 直接 executed）
- [x] 7.2 `conversationState.test.ts`：T4 TTL、过期确认、新账提醒
- [x] 7.3 `intentRouter` 集成：「发工资 5000」「吃饭 35」「昨天花了多少」
- [x] 7.4 `npm test` 全通过（99 tests）
