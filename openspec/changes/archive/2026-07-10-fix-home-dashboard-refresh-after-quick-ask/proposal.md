## Why

首页嵌入 `AiQuickAsk` 完成记账、改账、删账或设预算等写操作后，`handleActionResults` 会调用 `invalidateDashboardCache()` 清空 60 秒缓存，但 `HomeView` 仅在 `onMounted` 拉取 dashboard 数据，**同页不会重新请求**。用户留在首页时仍看到旧的今日支出/本月概览，与 AI 回复矛盾，体验像「写了但没生效」。

## What Changes

- 扩展 `useDashboardCache`：缓存失效时发布可订阅的刷新信号（如递增 `refreshToken`）
- `HomeView` 订阅刷新信号，在写操作成功后 **立即** 重新 `fetchDashboard` 并更新 UI
- `handleActionResults` 在影响 dashboard 的写操作成功后触发刷新信号（与现有 `invalidateDashboardCache` 合并）
- 明确 spec：`写操作后数据刷新` 须覆盖 **同页快捷问答**，不仅「返回首页时」
- （可选 P2）`BudgetView` / `ReportView` 若嵌入 AiQuickAsk 且存在同类本地缓存，同步订阅刷新

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `ai-chat-assistant`：`写操作后数据刷新` 增加同页 HomeView 即时刷新场景
- `frontend-mobile-ui`（或沿用 ai-chat-assistant）：HomeView dashboard 与 AiQuickAsk 联动刷新契约

## Impact

- **frontend/**：`useDashboardCache.ts`、`useActionResultsFeedback.ts`、`HomeView.vue`
- **backend/**：无变更
- **database/**：无变更
