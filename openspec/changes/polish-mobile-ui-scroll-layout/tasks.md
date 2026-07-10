## 1. 全局样式（frontend/src/styles）

- [x] 1.1 修改 `.page-container`：将 `min-h-screen` 改为 `calc(100dvh - tabbar - safe-area)`（含 100vh 回退），保留现有 padding-bottom
- [x] 1.2 新增全局 `van-swipe-cell` overflow 规则，隐藏未滑动时右侧删除区边线
- [x] 1.3 更新 `frontend/STYLES.md` 说明 `.page-container` 高度与 swipe-cell 约定

## 2. 首页固定顶区（frontend/src/views/HomeView.vue）

- [x] 2.1 将问候语 + 预算剩余卡片包裹为 `sticky top-0 z-10`，并设置与页面一致的背景色
- [x] 2.2 375px 视口验收：向下滚动时顶区固定，下方卡片正常滚动

## 3. 账单页分区滚动（frontend/src/views/TransactionsView.vue）

- [x] 3.1 页面根布局改为 flex 列 + `h-screen-tabbar`（或等价满高）
- [x] 3.2 固定 AppHeader、搜索、类型 Tab、分页器；列表区 `flex-1 min-h-0 overflow-y-auto`
- [x] 3.3 375px 视口验收：仅列表滚动，筛选区与分页器行为正确

## 4. 右滑删除视觉修复

- [x] 4.1 检查 `TransactionsView.vue` 列表容器圆角/overflow 与全局 swipe 样式配合
- [x] 4.2 检查 `CategoriesView.vue` 二级类目 swipe-cell 默认态无红线
- [x] 4.3 检查 `AiAssistantView.vue` 会话列表 swipe-cell 默认态无红线

## 5. AI 助手 SSE 流式（frontend）

- [x] 5.1 在 `frontend/src/api/` 实现 `chatStream`：fetch POST + SSE 解析（session/token/done 事件），复用 Authorization
- [x] 5.2 改 `AiAssistantView.vue` 的 `send()`：push 空 assistant 气泡，逐 token 追加 content，done 时处理 actionResults / pendingPreview / loadSessions
- [x] 5.3 处理错误与超时（Toast、清理空气泡），流式期间禁用重复发送
- [x] 5.4 验收：发送消息后 assistant 回复呈逐步出现（打字机效果），非一次性整段

## 6. 整体验收

- [x] 6.1 `/profile` 内容未溢出时无整页滚动条
- [x] 6.2 `npm run build`（frontend）通过，无 TypeScript 错误
