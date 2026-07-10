# 多意图 ExecutionPlan

| 字段 | 值 |
|------|-----|
| **变更 ID** | `multi-intent-execution-plan` |
| **归档日期** | 2026-07-10 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `ai-multi-intent-planning`、`ai-agent-kernel`、`ai-agent-platform`、`ai-memory-context-pipeline` |

## 背景

用户一句话包含多笔记账或「记账+查账」时，Pipeline 常将整句判为单笔 `record`，`parseAgent` 只输出一笔导致金额/类目错误。原有多意图拆句仅在 `general+low` 时触发，无法覆盖最常见的多笔记账场景。

## 变更内容

- 引入 **IntentPlanner 主路径**：`buildExecutionPlan` → `executePlan`（L0 规则 → L1 LLM → L2 fallback）
- **非阻塞顺序执行**：前序成功不因后序失败回滚；部分未识别段追问
- **Preview 策略 A**：高置信写操作先落库；仅最后一笔 preview 挂 `pending`
- 新增 `pipeline/planner/`（segmentMessage、buildExecutionPlan、executePlan）
- 规则支持无标点双日期合并句（如「昨天和今天都喝了下午茶都花了30」→ 两笔）
- 段间日期继承；查账段不继承记账日期
- 环境变量 `AI_USE_MULTI_PLAN`（默认 true）

## 交付物

- `backend/src/ai/pipeline/planner/*` 全模块
- `composePlanReply` 多段回复汇总
- `verifyMultiIntent.ts` 复合句验证脚本
- 单元测试 132 pass（含 segmentMessage / buildExecutionPlan / executePlan）
- `ARCHITECTURE.md` Pipeline 阶段图更新（含 Plan）
- `docs/superpowers/specs/2026-07-10-multi-intent-execution-plan-design.md`

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | pipeline/index、planner、kernelBridge deferPending、responseComposer、env |
| frontend/ | 无 API 契约变更；多笔 actionResults |
| database/ | 无结构变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-10-multi-intent-execution-plan/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-10-multi-intent-execution-plan/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-10-multi-intent-execution-plan/tasks.md) |
