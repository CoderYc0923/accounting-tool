## Why

移动端各 Tab 页在滚动布局、页面高度与交互细节上存在明显体验问题：首页关键信息随内容滚走、账单页整页滚动导致筛选区不稳定、`.page-container` 使用 `min-h-screen` 造成内容未溢出时仍可滚动、右滑删除未滑动时露出红色边线、AI 助手后端已支持 SSE 但前端仍一次性渲染回复。需要在不改动 API 契约的前提下统一修复这些 UI/UX 问题。

## What Changes

- **首页（HomeView）**：问候语与「本月预算剩余」卡片固定在顶部（sticky），下方内容独立滚动
- **账单明细（TransactionsView）**：搜索栏、类型 Tab、分页器固定；仅 `van-cell-group` 列表区域可滚动
- **全局 `.page-container`**：高度改为「视口高度 − TabBar − 安全区」，替代 `min-h-screen`，避免内容不足时出现多余滚动（影响所有 Tab 页及二级页）
- **全局 `van-swipe-cell`**：修复未滑动时右侧删除按钮红色边线外露（账单、类目、AI 会话列表等）
- **AI 助手（AiAssistantView）**：前端接入 `POST /api/ai/chat` SSE 流式（`stream: true`），assistant 回复逐段/逐字渲染，呈现打字机效果

## Capabilities

### New Capabilities

（无 — 均为既有能力的行为增强）

### Modified Capabilities

- `frontend-mobile-ui`：新增/修订页面滚动分区、`.page-container` 高度约定、`van-swipe-cell` 视觉规范
- `ai-chat-assistant`：明确前端 MUST 使用 SSE 流式渲染 assistant 回复（后端已具备）

## Impact

- **frontend/**：`HomeView.vue`、`TransactionsView.vue`、`AiAssistantView.vue`、`CategoriesView.vue`（swipe 样式）、`frontend/src/styles/index.css`（`.page-container` 全局）、可选新增 `useAiChatStream` composable 或扩展 `frontend/src/api/index.ts`
- **backend/**：无 API 契约变更；已有 `stream` 参数与 SSE 路由可直接复用
- **database/**：无变更
