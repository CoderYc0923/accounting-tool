## 1. Planner 骨架

- [x] 1.1 创建 `pipeline/planner/types.ts`：`PlanStep`、`ExecutionPlan`、`Segment`
- [x] 1.2 创建 `pipeline/planner/segmentMessage.ts`：标点+连接词切分
- [x] 1.3 创建 `pipeline/planner/buildExecutionPlan.ts`：L0 规则 → L1 LLM → L2 fallback
- [x] 1.4 在 `config/env.ts` 增加 `AI_USE_MULTI_PLAN`（默认 true，可回退）

## 2. 执行与编排

- [x] 2.1 创建 `pipeline/planner/executePlan.ts`：非阻塞顺序执行 + Preview 策略 A
- [x] 2.2 创建 `pipeline/planner/index.ts` 导出
- [x] 2.3 修改 `pipeline/index.ts`：Memory 后调用 buildExecutionPlan + executePlan；移除仅 general 拆句
- [x] 2.4 段间日期继承：复用 `temporalContext` / ResolvedContext

## 3. Planner 与 Composer

- [x] 3.1 增强 `kernel/planner/intentPlanner.ts`：部分段 unrecognized 标记
- [x] 3.2 修改 `responseComposer.ts`：多段成功+追问模板
- [x] 3.3 可选 `conversationState` 存 `lastPlan` 供续填

## 4. 测试

- [x] 4.1 `segmentMessage.test.ts`：逗号两笔、单段、连接词
- [x] 4.2 `buildExecutionPlan.test.ts`：两笔记账、记账+查账
- [x] 4.3 集成：「中午吃饭7元，下午咖啡6块」→ 2 笔正确类目金额
- [x] 4.4 集成：3 段第 3 段失败 → 前 2 成功 + 追问
- [x] 4.5 `npm test` 全通过

## 5. 文档

- [x] 5.1 设计详案已写入 `docs/superpowers/specs/2026-07-10-multi-intent-execution-plan-design.md`
- [x] 5.2 更新 `ARCHITECTURE.md` Pipeline 阶段图（含 Plan）
