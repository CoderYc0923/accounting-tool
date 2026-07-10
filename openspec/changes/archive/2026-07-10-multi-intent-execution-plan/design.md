## Context

详见 [docs/superpowers/specs/2026-07-10-multi-intent-execution-plan-design.md](../../../docs/superpowers/specs/2026-07-10-multi-intent-execution-plan-design.md)。

当前 `detectRuleBasedMultiIntent` / `planIntents` 仅在 `pipeline/index.ts` 的 `general+low` 分支调用；整句 `record` 高置信绕过拆句。

## Goals / Non-Goals

**Goals:** ExecutionPlan 主路径；规则 L0 + LLM L1 + fallback L2/L3；非阻塞执行；preview 策略 A。

**Non-Goals:** 并行写操作；跨会话 batch undo；重写 chatAgent 默认路径。

## Decisions

### 1. Planner 置于 Memory 之后、Execute 之前

`runChatTurn`: Memory → `buildExecutionPlan` → `executePlan` → Composer → Persist。

### 2. 模块布局

```
backend/src/ai/pipeline/planner/
  segmentMessage.ts
  buildExecutionPlan.ts
  executePlan.ts
  types.ts
  index.ts
```

`kernel/planner/intentPlanner.ts` 保留 LLM `planIntents`，由 `buildExecutionPlan` 调用。

### 3. Preview 策略 A（用户确认）

高置信 `executed` 立即落库；仅**最后一笔**需 preview 的写操作写 `session.pending`；中间步骤 preview 在 reply 列出「已识别待确认」但不落库。

### 4. 非阻塞

`executePlan` for-loop 不因单步 `slot_fill`/`preview`/`unrecognized` break（除 `pending_blocks`）；Composer 汇总全部 outcome。

### 5. LLM 成本控制

L0 规则覆盖逗号多笔记账；`AI_PLANNER_ENABLED=false` 时仅 L0+L2。

## Risks / Trade-offs

- **[Risk] 段间日期继承错误** → 复用 `temporalContext`，单测覆盖
- **[Risk] 多笔 actionResults 前端 Toast 过多** → 可选合并 Toast（P2）

## Migration Plan

`AI_USE_PIPELINE=true` 默认启用；可回退 `AI_USE_MULTI_PLAN=false`（实现时加 env）。

## Open Questions

- 中间 preview + 最后 record 的 pending 文案细化 → 实现阶段调 Composer 模板
