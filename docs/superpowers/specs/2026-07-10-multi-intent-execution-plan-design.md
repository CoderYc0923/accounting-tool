# Multi-Intent ExecutionPlan 设计

**日期：** 2026-07-10  
**状态：** 已评审（用户确认方案 B + 非阻塞执行 + preview 策略 A）

## 背景与问题

用户一句话含多个操作时（如「今天中午花了7元吃饭，下午喝了杯咖啡花了6块」），当前 Pipeline 将整句路由为单笔 `record`，`parseAgent` 只输出一笔，常出现类目/金额错误（如「奶茶 7 元」）。

根因：多意图拆句（`detectRuleBasedMultiIntent` / `planIntents`）**仅在** `intent.kind === general && confidence === low` 时触发；整句高置信 `record` 会绕过拆句。

## 目标

1. **IntentPlanner 主路径**：规则分段 → 逐段路由 → 必要时 LLM 拆句 → 产出 `ExecutionPlan[]`
2. **非阻塞顺序执行**：前序步骤成功不因后序失败而回滚；只读与已确认写操作照常完成
3. **LLM 兜底链**：规则优先；LLM 失败/部分识别时追问未识别段，不丢弃已识别段
4. **Preview 策略 A**：高置信写操作先落库；仅最后一笔不确定挂 `pending` preview

## 非目标

- 跨会话批量 undo
- 并行执行多写操作（仍顺序执行，避免 pending 冲突）
- 重写 chatAgent 为默认路径

## 架构

```
用户消息
  → Memory (ResolvedContext)
  → buildExecutionPlan()
       ├─ L0: segmentMessage() 规则切分
       ├─ 每段 routeIntent(segment, context)
       ├─ L1: mightBeMultiIntent / 多金额启发 → planIntents (LLM)
       └─ L2: LLM 失败 → 单段降级或标记 unrecognized 段
  → executePlan(plan)  // 顺序、非阻塞
  → composePlanReply(results[])
  → persist
```

### ExecutionPlan 类型

```ts
interface PlanStep {
  index: number;
  sourceText: string;
  intent: RoutedIntent;
  status: 'pending' | 'executed' | 'preview' | 'slot_fill' | 'skipped' | 'unrecognized';
  outcome?: ExecutionResult;
}

interface ExecutionPlan {
  mode: 'single' | 'multi';
  steps: PlanStep[];
  plannerSource: 'rule' | 'llm' | 'fallback';
}
```

### 分段规则（Segmenter）

1. 强切分：`，` `,` `；` `。` `！` `？` 换行
2. 弱切分（段首）：`然后` `还有` `另外` `以及`
3. 段间继承：`ResolvedContext` / 前段解析的日期（「今天」）向后续无日期段传递

### Planner 兜底链

| 层级 | 条件 | 行为 |
|------|------|------|
| L0 | 规则切分 ≥2 段且 ≥2 非 general | `plannerSource: rule`，不调用 LLM |
| L1 | 单段但多金额 / mightBeMultiIntent | `planIntents()` LLM 拆句 |
| L2 | LLM 超时/JSON 无效 | 回退单段路由；或标记尾部为 `unrecognized` |
| L3 | 多段中部分 general | 已识别段进入 plan；未识别段 `slot_fill` 追问 |

环境变量：沿用 `AI_PLANNER_ENABLED`；可新增 `AI_PLANNER_TIMEOUT_MS`。

## 执行语义（非阻塞）

按 `plan.steps` 顺序：

| 步骤类型 | 行为 |
|----------|------|
| 只读 (spending_query / spending_detail) | 立即执行，写入 outcome |
| 写 (record / budget / category / destructive) | 过 Gate；见 Preview 策略 A |
| general（建议/闲聊/总结） | `chatAgentAdapter` 仅处理该 `sourceText` 片段 |
| unrecognized | 不执行；Composer 生成段序号追问 |

**pending 冲突：** 若 session 已有 pending，新写步骤 `skipped`，回复提醒先确认。

### Preview 策略 A

- 高置信 `record`（Gate `executed`）→ **立即落库**，继续下一步
- 任一步 `preview` 或 `slot_fill` → 记录 outcome，**继续**后续只读/general 步骤
- **仅最后一笔**需 preview 的写操作写入 `session.pending`（前面已落库的不回滚）
- 若中间某笔 preview 且后面还有写操作：前面 preview 不落库，挂 pending 时以**最后一笔待确认写操作**为准（中间笔记入 reply 说明「已识别待确认」）

回复示例：

```
已记录：2026-07-10 ¥7 · 午餐
已记录：2026-07-10 ¥6 · 咖啡
```

或部分失败：

```
已记录 2 笔：午餐 ¥7、咖啡 ¥6
第 3 句「帮我看看预算」需要补充：是要设置预算还是查看本月预算状态？
```

## 模块变更

| 路径 | 职责 |
|------|------|
| `pipeline/planner/segmentMessage.ts` | 规则切分 + 上下文继承 |
| `pipeline/planner/buildExecutionPlan.ts` | L0–L3 编排 |
| `pipeline/planner/executePlan.ts` | 顺序非阻塞执行 |
| `pipeline/index.ts` | 用 plan 替代「仅 general 拆句」 |
| `kernel/planner/intentPlanner.ts` | 增强 LLM schema、部分失败 |
| `kernel/composer/responseComposer.ts` | 多段结果拼接 |
| `kernel/session/conversationState.ts` | 可选 `lastPlan` 续填 |

## 测试要点

- 「中午吃饭7元，下午咖啡6块」→ 2 笔 record，金额类目正确
- 「昨天午饭35，本月花了多少」→ record + spending_query
- LLM 失败时规则降级不整句误记
- 3 段中第 3 段 unrecognized → 前 2 段成功 + 追问
- 中间 preview、最后高置信 → 策略 A pending 行为

## 风险

- LLM 拆句成本：L0 覆盖常见逗号场景，减少调用
- 段间日期继承错误：单测 + `temporalContext` 复用
- Composer 过长：多段模板优先，可选 LLM 润色首段
