# 首页快捷问答后 Dashboard 即时刷新

| 字段 | 值 |
|------|-----|
| **变更 ID** | `fix-home-dashboard-refresh-after-quick-ask` |
| **归档日期** | 2026-07-10 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `ai-chat-assistant`、`frontend-mobile-ui` |

## 背景

首页 `AiQuickAsk` 完成记账等写操作后，`invalidateDashboardCache()` 会清空缓存，但 `HomeView` 仅在 `onMounted` 拉数据，用户留在首页仍看到旧的今日支出/本月概览。

## 变更内容

- `useDashboardCache` 增加 `dashboardRefreshToken`，失效缓存时递增
- `HomeView` 监听 token 变化，静默重新 `fetchDashboard`
- 纯查询不触发刷新；写操作经现有 `handleActionResults` 路径触发

## 交付物

- `frontend/src/composables/useDashboardCache.ts`（token + `reloadDashboard`）
- `frontend/src/views/HomeView.vue`（watch 同页刷新）

## 影响范围

| 模块 | 说明 |
|------|------|
| frontend/ | 首页 dashboard 与 AiQuickAsk 联动 |
| backend/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-10-fix-home-dashboard-refresh-after-quick-ask/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-10-fix-home-dashboard-refresh-after-quick-ask/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-10-fix-home-dashboard-refresh-after-quick-ask/tasks.md) |
