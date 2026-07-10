## Why

前端仍存在三类体验不一致：确认弹窗混用 `showConfirmDialog` 函数式 API 与少量 `van-dialog`；从「我的」/首页进入的二级页（类目、家庭、预算等）缺少返回入口；个人中心内嵌 AI 模型设置显得拥挤，且 DeepSeek Key 输入框易被浏览器自动填充或 `sk-...` placeholder 误解为已有 Key。需要统一 Vant 4 弹窗模式、补全子页导航，并将 AI 模型设置独立为二级页。

## What Changes

- **AI 会话列表**：恢复 `van-swipe-cell` 左滑删除（配合 `van-dialog` 确认）
- **全局确认弹窗**：废弃 `showConfirmDialog` / `vantConfirm` 函数式调用，统一为声明式 `van-dialog`（可抽取 `AppConfirmDialog` 复用组件）
- **子页返回**：为二级页 `AppHeader` 启用 `showBack`，通过路由 `meta.back` 或 `router.back()` 返回来源页
- **AI 模型设置二级页**：新增 `AiSettingsView.vue`（路由 `/profile/ai-settings`），个人中心改为入口 cell；接入教程改为 `van-dialog` 展示 Markdown 摘要
- **DeepSeek Key 输入**：未配置时输入框 MUST 为空；禁用浏览器 autofill；仅显示 `keyHint` 状态，placeholder 改为中性文案

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `frontend-mobile-ui`：统一 `van-dialog` 确认弹窗、二级页返回导航规范
- `ai-chat-assistant`：会话列表左滑删除交互
- `ai-model-byok`：AI 设置独立二级页、教程弹窗、Key 输入态展示规则（若 spec 不存在则 delta 新建要点）

## Impact

- **frontend/**：`AiAssistantView.vue`、各 view 确认弹窗、`AppHeader.vue`、`router/index.ts`、新增 `AiSettingsView.vue`、可选 `AppConfirmDialog.vue`、`useVantFeedback.ts` 重构
- **backend/**：无变更
- **openspec/specs/**：视 `ai-model-byok` 是否存在决定 delta 目标
