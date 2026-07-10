## Context

当前调用链（有 bug）：

```
GET /ai-report
  → generateConsumptionReport()
      → SQL 聚合 ✓
      → orchestrateReportNarrative(userId, report)
          → runReportAgent(userId, period)
              → generateConsumptionReport()  ← 无限递归
```

前端 Axios 全局 `timeout: 15000`，后端挂起后浏览器显示 **canceled**。

`runReportAgent` 本应从 SQL 数据生成 narrative 并写入 `ai_report_summaries`，但被错误地通过 `orchestrateReportNarrative` 重入。

## Goals / Non-Goals

**Goals:**

- `/api/reports/ai-report` 在 LLM 可用时 45s 内返回；LLM 不可用/超时时数秒内返回模板 narrative
- 消除 `generateConsumptionReport` ↔ `runReportAgent` 循环依赖
- 前端不再因 15s 全局超时误 cancel 正常慢请求

**Non-Goals:**

- 报告页拆分为「先统计后 narrative 流式」两阶段 API（后续优化）
- 修改 RAG 索引逻辑
- 更换 LLM 提供商

## Decisions

### 1. 拆分 SQL 聚合函数

**选择**：新增 `buildConsumptionReportData(userId, period)` 于 `aiService.ts`，返回无 `narrative` 的 report 对象（现有 SQL 逻辑原样迁移）。

**理由**：单一数据源，供 `generateConsumptionReport` 与 `runReportAgent` 共用，避免 duplicate SQL。

### 2. 修复 narrative 生成路径

**选择**：

- 新增 `generateReportNarrative(userId, reportData)`（或在 reportAgent 内 `narrateReport(userId, reportData)`）：接收已聚合数据，调用 LLM + 可选写 summary
- `orchestrateReportNarrative(userId, report)` → 直接调用 `narrateReport`，**禁止**调用 `runReportAgent`
- `generateConsumptionReport` → `buildConsumptionReportData` + `narrateReport`
- `runReportAgent` → `buildConsumptionReportData` + `narrateReport`（与上等价，保留 agent 入口）

**文件**：`aiService.ts`、`orchestrator.ts`、`reportAgent.ts`

### 3. LLM 调用超时

**选择**：对 report chain `invoke` 包 `Promise.race` 或 LangChain `timeout` 选项（25s），超时走 `buildTemplateNarrative`。

**理由**：防止外部 API 慢导致长时间挂起。

### 4. 前端超时与错误 UX

**选择**：

- `reportApi.aiReport` 单独 `timeout: 45000`
- `ReportView.load()` catch 时 `showToast('报告加载失败，请稍后重试')`

**文件**：`frontend/src/api/index.ts`、`ReportView.vue`

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 拆分后 runReportAgent 与 generateConsumptionReport 行为不一致 | 共用 `narrateReport` 单函数 |
| 45s 仍不够慢网络 | 后续可做两阶段加载 |
| summary 重复写入 | narrateReport 内写一次，幂等按 period+user 可选 dedupe（本变更不强制） |

## Migration Plan

1. 后端拆分 + 修复递归（无 DB 迁移）
2. 本地 curl `/api/reports/ai-report?period=month` 验证 <5s（无 LLM）或 <45s（有 LLM）
3. 前端加长 timeout + 错误 Toast
4. `npm run build` backend + frontend

## Open Questions

- 无阻塞项
