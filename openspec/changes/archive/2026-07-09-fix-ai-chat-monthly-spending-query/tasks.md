## 1. 后端 — get_monthly_spending_summary Tool

- [x] 1.1 新建 `backend/src/ai/langchain/tools/getMonthlySpendingSummary.ts`：month/type 参数、monthDateRange SQL 聚合、返回 total + transactionCount
- [x] 1.2 在 `backend/src/ai/langchain/tools/index.ts` 的 `createSqlTools` 中注册新 Tool
- [x] 1.3 更新 `queryTransactions.ts` description：明确仅用于明细，月度总额用 get_monthly_spending_summary

## 2. 后端 — spendingPeriod 时间解析

- [x] 2.1 新建 `backend/src/utils/spendingPeriod.ts`：relativePeriod / month / year / startDate-endDate 服务端算区间
- [x] 2.2 `getCategoryBreakdown` 接入同一套时间参数
- [x] 2.3 单元测试 `spendingPeriod.test.ts`（含用户话术场景表）

## 3. 后端 — Prompt 与工具路由

- [x] 3.1 更新 `backend/src/ai/langchain/prompts/chat.ts`：A–H 查账路由 + relativePeriod 映射表 + 工作方式说明
- [x] 3.2 确认 `getBudgetStatus` / `getCategoryBreakdown` description 与 Prompt 一致

## 4. 后端 — 验证

- [x] 4.1 运行 `backend` 下 `npm run build`（tsc）确保无类型错误
- [x] 4.2 运行 `npm test`：spendingPeriod 场景测试覆盖「本月/上周/近7天/今年/2024年」等 SQL 区间

## 5. 前端 — ragAvailable 提示

- [x] 5.1 在 `frontend/src/views/AiAssistantView.vue` 解析 chat 响应的 `ragAvailable`，为 false 时展示一次性 `van-notice-bar` 提示
- [x] 5.2 运行 `frontend` build 验证无类型错误

## 6. 文档

- [x] 6.1 在 `backend/COMMENTS.md` 说明 ragAvailable 判定逻辑与 RAG/SQL 分工
