## 1. 消除循环调用（backend/）

- [x] 1.1 在 `backend/src/services/aiService.ts` 提取 `buildConsumptionReportData(userId, period)`（纯 SQL 聚合，无 narrative）
- [x] 1.2 重构 `generateConsumptionReport`：调用 `buildConsumptionReportData` + narrative 函数，移除对会重入的 orchestrator 路径
- [x] 1.3 在 `backend/src/ai/langchain/agents/reportAgent.ts` 提取 `narrateReport(userId, reportData)`；`runReportAgent` 改为 `buildConsumptionReportData` + `narrateReport`
- [x] 1.4 修复 `backend/src/ai/orchestrator.ts` 中 `orchestrateReportNarrative`：使用已传入 report 调用 `narrateReport`，禁止调用 `runReportAgent`

## 2. LLM 超时降级（backend/）

- [x] 2.1 为 report narrative LLM `invoke` 增加超时（约 25s），超时走 `buildTemplateNarrative`
- [x] 2.2 确认 LLM 失败/超时路径仍写入或跳过 summary 且不抛未捕获异常

## 3. 前端超时与错误提示（frontend/）

- [x] 3.1 `frontend/src/api/index.ts`：`reportApi.aiReport` 设置 `timeout: 45000`
- [x] 3.2 `frontend/src/views/ReportView.vue`：`load()` 失败时 Toast 提示，避免静默 canceled

## 4. 验收

- [x] 4.1 curl `GET /api/reports/ai-report?period=month`（带 JWT）45s 内返回 200
- [x] 4.2 报告页切换「本月」Tab 不再出现 canceled
- [x] 4.3 `npm run build`（backend + frontend）通过
