## Context

当前移动端布局基于 `MainLayout.vue`（底部 `van-tabbar`）+ 各 View 内 `.page-container`（`min-h-screen` + 底部 padding）。AI 助手页已用 `h-screen-tabbar` + flex 列布局，但其他 Tab 页仍为整页滚动。后端 `POST /api/ai/chat` 在 `stream: true` 时返回 SSE（`session` → 多个 `token` → `done`），`orchestrateChatStream` 以 20 字符分块模拟流式；前端 `AiAssistantView` 仍走普通 JSON POST，一次性 push 完整 `data.reply`。

`van-swipe-cell` 在 `TransactionsView`、`CategoriesView`、`AiAssistantView` 会话列表中使用，未滑动时右侧 danger 按钮偶发露出 1–2px 红线，属 Vant 默认 overflow/宽度计算问题。

## Goals / Non-Goals

**Goals:**

- 首页、账单页滚动行为符合移动端预期（关键信息固定、列表区独立滚动）
- 全局 `.page-container` 高度与 TabBar 对齐，消除无内容溢出时的多余滚动
- 统一修复 swipe-cell 默认态视觉泄漏
- AI 助手接入已有 SSE，实现打字机式回复

**Non-Goals:**

- 不改后端 API 或数据库
- 不改为真 LLM token 级流式（后端仍为整段完成后分块 SSE）
- 不重构 MainLayout 路由结构
- 不改 AiQuickAsk 嵌入式组件的流式行为（可后续迭代）

## Decisions

### 1. 首页：sticky 顶区 + 内容区自然滚动

**方案**：外层保持 `.page-container`；将问候语 + 预算卡片包在 `sticky top-0 z-10` 容器内，背景 `bg-gray-50 dark:bg-bg-dark`（与页面底一致）避免滚动时透底。

**备选**：整页 flex + 中间 `overflow-y-auto` — 与全局 page-container 改动耦合更大，首页单独 sticky 更简单。

**文件**：`frontend/src/views/HomeView.vue`

### 2. 账单页：flex 列 + 中间 flex-1 overflow

**方案**：页面根节点 `flex flex-col h-screen-tabbar`（或复用与 AI 页相同高度 utility）；`AppHeader`、search、tabs、`van-pagination` 为 `flex-shrink-0`；列表外包 `flex-1 min-h-0 overflow-y-auto`。

**文件**：`frontend/src/views/TransactionsView.vue`

### 3. 全局 `.page-container` 高度

**方案**：将 `min-h-screen` 改为与 `.h-screen-tabbar` 一致的 `min-height` 计算：

```css
min-height: calc(100dvh - var(--van-tabbar-height, 50px) - env(safe-area-inset-bottom, 0px));
/* 100vh 回退 */
```

保留现有 `padding-bottom`（TabBar 留白 + 16px）。二级页（带 AppHeader）若需「Header + 内容」满高，可在 View 层叠加 `flex flex-col min-h-[inherit]`，不在此次强制改所有二级页结构。

**文件**：`frontend/src/styles/index.css`，文档同步 `frontend/STYLES.md`

### 4. van-swipe-cell 红线修复

**方案**（组合）：

1. 在 `frontend/src/styles/index.css` 或 `vant-theme.css` 增加全局规则：
   - `.van-swipe-cell { overflow: hidden; }`
   - `.van-swipe-cell__wrapper { overflow: hidden; }`
2. 列表容器（`van-cell-group`）加 `overflow-hidden rounded-*` 若 inset 圆角导致露出
3. 删除按钮侧：`van-button` 保持 `square type="danger"`，确保 `#right` slot 宽度固定

**备选**：`before-close` / 自定义 width — 过重，优先 CSS overflow。

**文件**：`frontend/src/styles/index.css`；必要时 `TransactionsView.vue`、`CategoriesView.vue`、`AiAssistantView.vue` 外层 class

### 5. AI 流式：fetch + ReadableStream 解析 SSE

**方案**：新增 `aiApi.chatStream()`（或 composable `useAiChatStream`）：

- 使用 `fetch('/api/ai/chat', { method: 'POST', headers: { Authorization, Accept: 'text/event-stream' }, body: JSON.stringify({ message, sessionId, stream: true }) })`
- 不用 axios（axios 对 SSE 支持差）
- 解析 `data: {...}\n\n` 行：`session` 更新 sessionId；`token` 追加到当前 assistant message；`done` 触发 actionResults / loadSessions
- UI：send 时先 push 空 assistant 气泡，`token` 事件 `content += chunk`；`requestAnimationFrame` 或直写即可（块大小 20 字符已有打字感）
- 错误/超时：fallback 提示，移除空 assistant 或展示错误文案

**备选**：EventSource — 仅 GET，不适合 POST body。

**文件**：`frontend/src/api/index.ts`（或 `frontend/src/api/aiStream.ts`）、`frontend/src/views/AiAssistantView.vue`

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| sticky 顶区在 iOS 旧版 Safari 抖动 | 使用 `-webkit-sticky`、父级勿设 `overflow: hidden` |
| `.page-container` 改高度影响二级长页 | 长内容页仍靠 `overflow-y-auto` 子区；验收 `/budget`、`/categories` |
| SSE 与 axios 拦截器（401）不一致 | fetch 封装复用 token 读取逻辑，401 时跳转登录 |
| 流式仍为「假流式」（后端先算完再分块） | 首版满足打字机 UX；真 token 流留后续 |
| swipe overflow:hidden 影响圆角 inset | 在 cell-group 层单独处理圆角 |

## Migration Plan

1. 改 `index.css` 全局样式 → 本地 dev 逐 Tab 目测
2. 改 Home / Transactions / swipe 样式
3. 实现 SSE 客户端并改 AiAssistantView.send
4. `npm run build`（frontend）无 TS 错误
5. 375px 视口手动验收五项需求

无部署迁移；纯前端发布。

## Open Questions

- AiQuickAsk 是否同步流式？**建议首版不改**，独立页优先。
- 首页 sticky 是否包含 RiskBadge？**按用户描述仅问候 + 预算卡片**。
