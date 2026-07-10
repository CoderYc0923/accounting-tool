## 1. 确认弹窗基础设施（frontend/src/components + composables）

- [x] 1.1 新增 `AppConfirmDialog.vue` + `useAppConfirm.ts`（内部 `van-dialog`，Promise 式 confirm）
- [x] 1.2 `useVantFeedback.ts` 改为 re-export `useAppConfirm`，废弃 `vantConfirm` 内 `showConfirmDialog` 调用

## 2. 全局迁移 van-dialog（frontend/src/views）

- [x] 2.1 `TransactionsView` 删除账单改用 `useAppConfirm`
- [x] 2.2 `BudgetView` 重置预算改用 `useAppConfirm`
- [x] 2.3 `ProfileView` 退出登录改用 `useAppConfirm`
- [x] 2.4 `CategoriesView` 删除类目/规则改用 `useAppConfirm`
- [x] 2.5 `FamilyView` 移除成员改用 `useAppConfirm`
- [x] 2.6 `AiAssistantView` 删除会话改用 `useAppConfirm`（移除独立 dialog 重复逻辑）
- [x] 2.7 在 `App.vue` 或各页挂载 `AppConfirmDialog` 单例

## 3. AI 会话左滑删除（frontend/src/views/AiAssistantView.vue）

- [x] 3.1 会话列表恢复 `van-swipe-cell` 左滑删除按钮

## 4. 二级页返回导航（frontend/src/router + views + AppHeader）

- [x] 4.1 `router/index.ts` 为二级路由添加 `meta.back`
- [x] 4.2 `AppHeader.vue` 支持 `backTo` prop 或自动读 `route.meta.back`
- [x] 4.3 `CategoriesView`、`BudgetView`、`FamilyView`、`ChartsView`、`ReportView` 启用 `show-back`

## 5. AI 模型设置二级页（frontend/src/views）

- [x] 5.1 新增 `AiSettingsView.vue`（Key 保存/清除、模型状态、教程 dialog）
- [x] 5.2 路由 `/profile/ai-settings`，`meta.tab` + `meta.back`
- [x] 5.3 `ProfileView` 移除内联 AI 卡片，改为入口 cell
- [x] 5.4 Key 输入框：`autocomplete="off"`、空初始值、中性 placeholder、已配置显示 keyHint 标签
- [x] 5.5 接入教程 `van-dialog` 展示步骤摘要

## 6. 验证

- [x] 6.1 确认全项目无 `showConfirmDialog` 直接调用（除 composable 内部）
- [x] 6.2 二级页返回与 AI 设置页手动验收
- [x] 6.3 `frontend` 执行 `npm run build` 通过
