## 1. Dashboard 刷新信号

- [x] 1.1 在 `useDashboardCache.ts` 增加 `dashboardRefreshToken`（ref），`invalidateDashboardCache` 递增 token
- [x] 1.2 导出 `reloadDashboard<T>()` 辅助函数（强制跳过缓存 fetch）

## 2. HomeView 订阅刷新

- [x] 2.1 `HomeView.vue`：`watch(dashboardRefreshToken)` 调用 reload 并更新 `data`
- [x] 2.2 同页刷新不显示全屏 loading，仅首屏 `onMounted` 显示

## 3. 验证

- [x] 3.1 手动验证：首页 AiQuickAsk 记账后今日支出/本月数字即时变化
- [x] 3.2 手动验证：仅查询「本月花了多少」不触发多余全页刷新
- [x] 3.3 确认 `handleActionResults` 路径无需改 AiQuickAsk（已通过 invalidate 触发 token）
