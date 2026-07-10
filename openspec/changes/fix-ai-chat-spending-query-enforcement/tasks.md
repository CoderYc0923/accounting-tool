## 1. 意图识别

- [x] 1.1 新增 `backend/src/ai/langchain/spendingQueryIntent.ts`：`detectSpendingQueryIntent(message)` 覆盖本月/上月/上周/近7天/今年等 + expense/income
- [x] 1.2 新增 `spendingQueryIntent.test.ts`（至少 15 个用例，含误匹配排除）

## 2. SQL 聚合复用

- [x] 2.1 从 `getMonthlySpendingSummary.ts` 导出 `fetchMonthlySpendingSummary(userId, params)` 供 Tool 与兜底共用
- [x] 2.2 新增 `stepsUsedAggregationTool(steps)` 辅助判断 intermediateSteps

## 3. chatAgent 兜底

- [x] 3.1 `chatAgent.ts`：Agent 执行后，intent 命中且未调聚合 Tool → 强制 SQL + 模板/轻量二次回复
- [x] 3.2 当强制聚合 total>0 但 LLM 回复声称 0 时，覆盖为正确总额
- [x] 3.3 添加 `spending_query_tool_skipped` warn 日志

## 4. 验收

- [x] 4.1 `npm test`（backend）通过
- [x] 4.2 手动验证：用户有本月 expense 时问「这个月我花了多少了」→ 回复总额与 DB 一致（非 0）
- [x] 4.3 `actionResults` 或 intermediateSteps 可观测（强制路径可记录 synthetic actionResult 或日志）
