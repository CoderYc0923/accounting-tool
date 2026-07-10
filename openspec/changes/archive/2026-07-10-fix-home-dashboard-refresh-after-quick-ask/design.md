## Context

当前数据流：

```
AiQuickAsk → handleActionResults → invalidateDashboardCache()（清 cache）
HomeView.onMounted → fetchDashboard()（仅首次/重新进入页面）
```

`invalidateDashboardCache` 只置 `cache = null`，**没有通知已挂载的 HomeView**。用户不离开首页则 `data` ref 保持旧值。

影响 dashboard 的 `actionResults`：`transaction_created`、`transaction_updated`、`transaction_deleted`、`budget_set`、`budget_applied`（已在 `toastForAction` 中 invalidate）。

## Goals / Non-Goals

**Goals:**

- 首页同页 AiQuickAsk 写操作成功后，今日支出/本月概览/类目 breakdown 等 **立即更新**
- 保持 60s 缓存策略，避免无写操作时重复请求
- 复用现有 `handleActionResults` 入口，不散落各页面手动刷新

**Non-Goals:**

- 报告页 AI 报告内容自动重生成（ReportView 的 `aiReport` 另议）
- 后端 API 变更
- 全站 Pinia 化 dashboard

## Decisions

### 1. 刷新信号：`refreshToken` 递增

在 `useDashboardCache.ts` 导出：

```ts
export const dashboardRefreshToken = ref(0);
export function invalidateDashboardCache() {
  cache = null;
  dashboardRefreshToken.value += 1;
}
```

`HomeView` 使用 `watch(dashboardRefreshToken, () => reloadDashboard())`，`reload` 跳过 stale 缓存（已 invalidate 会走网络）。

**备选：** `mitt` 事件总线 — 多一个依赖，不如 ref 简单。

### 2. 刷新范围

首版仅 `HomeView` 订阅。`BudgetView` 若用独立 API 加载，P2 可加 `budgetRefreshToken` 或页面内 `emit`。

### 3. 加载态

同页刷新时 **不** 全屏 `loading`（避免闪烁），静默更新 `data`；仅首屏 `onMounted` 显示 loading。

### 4. 无 actionResults 的写操作

若 AI 未返回 `actionResults` 但确实写库（罕见），不在本变更范围；依赖后端 actionResults 契约。

## Risks / Trade-offs

- **[Risk] 连续多次写操作触发多次请求** → `watch` 内可 `debounce` 300ms 或复用 `inflight` Promise（已有）
- **[Risk] token 递增但页面未挂载** → 无害，下次进入 onMounted 会 fetch 新数据

## Migration Plan

纯前端发布，无迁移。

## Open Questions

- ReportView / BudgetView 嵌入 AiQuickAsk 后是否也要即时刷新？**首版只做 HomeView**，其余按需跟进。
