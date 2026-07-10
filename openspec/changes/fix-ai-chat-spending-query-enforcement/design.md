## Context

**复现结果**（2026-07-09）：
- 用户 `98934b1d-1c1b-4ac4-9495-77d82474bc39` 本月 expense：3 笔，SUM=36
- `runChatAgent('这个月我花了多少了')` → reply「总支出为 0 元」，`actionResults: []`
- SQL Tool `get_monthly_spending_summary` 本身正确；失败点在 **LLM 未调 Tool**

现有 spec（`ai-chat-assistant` §月度花费问答准确性）已要求 MUST 调 SQL Tool，但无服务端 enforcement。

## Goals / Non-Goals

**Goals:**
- 「本月/这个月/上周…花了多少」在有数据时返回与 DB 一致的总额
- LLM 不调 Tool 时由服务端兜底，用户无感知
- 可测试的意图识别（不依赖 LLM）

**Non-Goals:**
- 不替换 Agent 架构或 LLM 模型
- 不为所有 SQL 问法做通用 intent（先覆盖高频聚合查账）
- 不改动前端 UI

## Decisions

### 1. 轻量规则意图识别（非 LLM）

**文件**：`backend/src/ai/langchain/spendingQueryIntent.ts`

**输入**：用户 message + 可选 chat_history 最近一条（处理「那上周呢」）

**输出**：
```ts
{ kind: 'spending_total'; relativePeriod?: RelativePeriod; month?: string; year?: string; type: 'expense'|'income'|'both' } | null
```

**规则示例**：
- `/这个月|本月|当月/` + `/花了|支出|消费/` → `{ relativePeriod: 'this_month', type: 'expense' }`
- `/上周|上个星期/` → `last_week`
- `/近7天|最近七天/` → `last_7_days`
- 排除：含「餐饮/交通/某类目」→ 交给 category breakdown，不命中 spending_total

**理由**：查账口语模式有限、需确定性；LLM 分类增加延迟且不稳定。

### 2. chatAgent 双阶段兜底

**流程**：

```
1. detectSpendingQueryIntent(message)
2. executor.invoke(...)  // 正常 Agent
3. if intent && !stepsUsedAggregationTool(steps):
     a. summary = await runMonthlySpendingSummary(userId, intent params)  // 直接调 SQL
     b. 二次 invoke 或 template：「根据系统查询，{period}支出 {total} 元（{count} 笔）」
4. if intent && summary.total > 0 && reply claims 0 without tool → 强制用 (3b) 覆盖
```

**优先**：若 LLM 已正确调 Tool 且 total 一致 → 保留 LLM 自然语言。

**备选**：完全 bypass Agent，intent 命中则只调 SQL + 模板回复 — 拒绝，丢失多轮语气；采用「先 Agent、后兜底」。

### 3. 抽取可复用 SQL 函数

从 `getMonthlySpendingSummary.ts` 导出 `fetchMonthlySpendingSummary(userId, params)`，供 Tool 与兜底共用，避免重复 SQL。

### 4. 日志与可观测

`logger.warn` 当 intent 命中但 LLM 跳过 Tool：`spending_query_tool_skipped`，含 userId、message 摘要。

## Risks / Trade-offs

- **[Risk] 误匹配意图** → 保守正则 + 排除类目/明细关键词；单元测试覆盖
- **[Risk] 二次 LLM 调用增加延迟** → 兜底路径可用纯模板回复（无二次 invoke）
- **[Trade-off] 规则无法覆盖所有口语** → 未命中 intent 仍走原 Agent + Prompt

## Migration Plan

1. 部署 backend 变更，无需 DB 迁移
2. 验证：`npm test` + 手动 `debugChatAgent` 或 curl
3. 回滚：移除 intent 检测与兜底块

## Open Questions

（无）
