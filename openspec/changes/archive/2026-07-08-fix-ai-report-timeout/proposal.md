## Why

`GET /api/reports/ai-report?period=month` 在前端表现为请求 **canceled**（Axios 15s 超时）。根因是后端存在 **循环调用**：`generateConsumptionReport` → `orchestrateReportNarrative` → `runReportAgent` → 再次 `generateConsumptionReport`，导致栈溢出或长时间挂起，无法在超时内返回。需拆分 SQL 聚合与 LLM narrative 生成，消除递归，并补充 LLM 超时降级与前端合理超时。

## What Changes

- 拆分 `generateConsumptionReport`：SQL 统计独立为 `buildConsumptionReportData`，narrative 单独生成
- 修复 `orchestrateReportNarrative`：使用已传入的 report 对象调用 LLM，**不再**调用 `runReportAgent`（避免重入）
- 修复 `runReportAgent`：仅调用 `buildConsumptionReportData` 一次，再生成 narrative
- 为 report LLM 调用增加超时（如 25s）与模板 fallback（已有 catch，需确保不阻塞）
- 前端 `reportApi.aiReport` 使用更长 timeout（如 45s），并在失败时 Toast 提示
- 可选：报告页无 narrative 时仍展示 SQL 统计区块（降级体验）

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `ai-agent-platform`：消费报告链路不得循环调用；LLM 失败/超时须快速 fallback
- `api-performance`：ai-report 接口须在合理时间内返回（含 fallback 场景）

## Impact

- **backend/**
  - `backend/src/services/aiService.ts` — 拆分 SQL / narrative
  - `backend/src/ai/orchestrator.ts` — 修复 `orchestrateReportNarrative`
  - `backend/src/ai/langchain/agents/reportAgent.ts` — 使用拆分后的数据函数
- **frontend/**
  - `frontend/src/api/index.ts` — aiReport 超时
  - `frontend/src/views/ReportView.vue` — 错误提示
- **database/** — 无变更
