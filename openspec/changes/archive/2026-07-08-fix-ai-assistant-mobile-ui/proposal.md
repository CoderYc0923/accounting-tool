## Why

AI 助手页上线后存在多处移动端体验缺陷：输入框被 TabBar 遮挡、底部 Tab 高亮不随路由更新、「新对话」无明确反馈、页面未充分使用 Vant 4 组件。同时 `MainLayout` 对非 Tab 子路由（如 `/budget`）回退高亮首页，影响全局导航感知。需要在不改动后端 API 契约的前提下，统一修复 AI 助手与全局前端交互/样式问题，并将 Vant 4 明确写入 OpenSpec 项目上下文。

## What Changes

- **OpenSpec 上下文**：`openspec/config.yaml` 技术栈补充 Vant 4 及按需引入约定
- **AI 助手移动端布局**：修复 safe-area、动态视口高度（`dvh`）、输入区不被 TabBar 遮挡；聊天区与输入区 flex 布局，移除冲突的 `page-container` padding
- **AI 助手 Vant 统一**：消息气泡改用 `van-cell`/`van-space` 或统一 chat 样式；会话侧栏用 `van-nav-bar` + `van-cell-group`；空态/加载用 `van-empty`/`van-loading`
- **新对话流程**：点击「新对话」立即生成客户端 sessionId（UUID），清空消息区并 Toast 提示；首条消息发送后写入后端并刷新列表
- **TabBar 高亮**：修正路由匹配逻辑（含 `/budget`、`/charts` 等子页归属）；移除 `v-model` 与 `route` 模式冲突
- **AppHeader safe-area**：顶栏适配 `env(safe-area-inset-top)`，或迁移为 `van-nav-bar`
- **全局扫雷**：375px 视口下修复已发现的交互/样式问题（Home 进度条统一、Profile popup safe-bottom、AiQuickAsk 移动端发送等）

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `frontend-mobile-ui`：TabBar 路由高亮规则、AppHeader safe-area、Vant 4 在 OpenSpec 上下文中的明确要求、AI 助手页纳入 Vant 迁移验收范围
- `ai-chat-assistant`：新对话交互、AI 助手移动端布局与 Vant 组件一致性

## Impact

- **frontend/**：`AiAssistantView.vue`、`MainLayout.vue`、`AppHeader.vue`、`index.css`、`HomeView.vue`、`ProfileView.vue`、`AiQuickAsk.vue` 等
- **openspec/config.yaml**：项目上下文技术栈更新
- **backend/**：无 API 变更（新会话仍由首条 `POST /chat` + `sessionId` 创建）
