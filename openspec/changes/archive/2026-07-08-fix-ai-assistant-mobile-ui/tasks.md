## 1. OpenSpec 与样式基础

- [x] 1.1 `openspec/config.yaml` 前端技术栈补充 Vant 4 及按需引入说明
- [x] 1.2 `frontend/src/styles/index.css` 统一 `.safe-top` / `.safe-bottom` 工具类（含 safe-area）

## 2. TabBar 与路由（frontend/src/layouts + router）

- [x] 2.1 `router/index.ts` 为子路由添加 `meta.tab`（如 `/budget`→`/profile`，`/charts`→`/`）
- [x] 2.2 `MainLayout.vue` 按 `meta.tab` 或路径映射计算激活 Tab，修复错误回退首页
- [x] 2.3 移除 TabBar `v-model` 与 `route` 模式冲突，验证 5 个 Tab + 子页高亮

## 3. AppHeader 安全区（frontend/src/components）

- [x] 3.1 `AppHeader.vue` 增加顶部 safe-area 与 44px 最小触控区

## 4. AI 助手页重构（frontend/src/views/AiAssistantView.vue）

- [x] 4.1 flex + `100dvh` 布局，移除聊天区 `page-container`，修复输入框遮挡
- [x] 4.2 空态/加载/会话列表改用 Vant（`van-empty`、`van-loading`、`van-cell-group`）
- [x] 4.3 `newSession()` 预生成 UUID + Toast；首条消息绑定 sessionId
- [x] 4.4 会话侧栏 popup 增加 safe-area 内边距

## 5. 全局扫雷（frontend/src）

- [x] 5.1 `HomeView.vue` 预算进度条统一为 `van-progress`
- [x] 5.2 `ProfileView.vue` 隐私锁 popup 加 `.safe-bottom`
- [x] 5.3 `AiQuickAsk.vue` 增加发送按钮，不依赖 Enter
- [x] 5.4 375px 视口手动回归：5 Tab、AI 助手输入、新对话、子页 Tab 高亮

## 6. 验证

- [x] 6.1 `frontend` 执行 `npm run build` 通过
- [x] 6.2 记录并修复回归中发现的其余交互/样式问题（若有）
