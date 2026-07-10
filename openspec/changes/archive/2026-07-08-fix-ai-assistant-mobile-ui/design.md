## Context

AI 助手页（`AiAssistantView.vue`）使用固定 `100vh - 50px` 高度 + 底部输入条，与 `MainLayout` 的 `van-tabbar`（含 safe-area）叠加后，在 iPhone 等设备上输入框被遮挡。`MainLayout` 的 Tab 激活逻辑对 `/budget`、`/charts` 等无 Tab 项的路由回退为 `'/'`，导致首页始终高亮。新对话按钮仅清空本地 state，无 UUID 预分配与用户反馈。

项目已接入 Vant 4，但 OpenSpec `config.yaml` 未写明，AI 助手页仍混用原生 div 气泡与无效 class `safe-area-inset-bottom`（实际 CSS 为 `.safe-bottom`）。

## Goals / Non-Goals

**Goals:**

- 375px 移动视口下 AI 助手输入框完全可见、可点击
- TabBar 激活态与当前路由一致（含子页面归属映射）
- 「新对话」有明确 UI 反馈，首条消息可绑定预生成 sessionId
- AI 助手页主要交互控件统一 Vant 4
- 修复审计发现的跨页面样式/交互问题
- 更新 `openspec/config.yaml` 明确 Vant 4 技术栈

**Non-Goals:**

- 新增后端 API（会话仍由 `POST /chat` + `sessionId` 创建）
- 重写全部页面为 100% Vant（仅修已发现问题）
- 软键盘顶起方案的复杂 polyfill（首版用 `dvh` + flex 布局）

## Decisions

### 1. AI 助手布局：全屏 flex 列，不用 page-container

**选择**：根容器 `flex flex-col h-[100dvh]` 或 `min-h-[100dvh]`，中间消息区 `flex-1 overflow-y-auto`，底部输入区 `flex-shrink-0` + `.safe-bottom` padding；**移除**聊天区上的 `page-container` class。

**理由**：`page-container` 为 Tab 子页预留 TabBar padding，AI 页自有输入条，双重 padding 导致空白与遮挡。

**文件**：`frontend/src/views/AiAssistantView.vue`、`frontend/src/styles/index.css`（统一 safe-area 工具类）

### 2. TabBar 高亮：路由映射表 + 仅 route 模式

**选择**：定义 `tabRouteMap` 将子路由映射到 Tab path，例如 `/budget` → 无 Tab 时保持最近 Tab 或映射到 `/profile` 相关 — 实际上 budget/charts/report 从 profile/home 进入，应 **不高亮任何 Tab 或高亮来源 Tab**。

更合理方案：
```typescript
const tabPaths = ['/', '/transactions', '/add', '/ai', '/profile'];
function resolveActiveTab(path: string): string {
  if (path === '/' || path === '') return '/';
  if (path.startsWith('/transactions')) return '/transactions';
  if (path.startsWith('/add')) return '/add';
  if (path.startsWith('/ai')) return '/ai';
  if (path.startsWith('/profile') || path.startsWith('/budget') || path.startsWith('/categories') 
      || path.startsWith('/family') || path.startsWith('/charts') || path.startsWith('/report')) 
    return '/profile'; // 或按 meta.tabOwner 配置
}
```

**修正**：子页面从「我的」进入的映射到 `/profile`；从首页入口的 `/charts`、`/report` 映射到 `/`。使用 router `meta.tab` 字段更清晰：

```typescript
// router child routes add meta: { tab: '/profile' }
```

**移除** `van-tabbar` 上冗余 `v-model`，仅用 `route` + 正确 `name` 匹配，或保留 computed active 但 fix fallback 为 `undefined` 而非 `'/'`。

**文件**：`MainLayout.vue`、`router/index.ts`

### 3. 新对话：客户端 UUID + Toast

**选择**：`newSession()` 调用 `crypto.randomUUID()` 赋给 `activeSessionId`，清空 messages，Toast「已开始新对话」；首条 `send()` 带该 sessionId，后端 `ensureSession` upsert。

**备选**：POST 创建空会话 — 需后端改动，首版不做。

**文件**：`AiAssistantView.vue`

### 4. AI 助手 Vant 组件化

| 区域 | 组件 |
|------|------|
| 顶栏 | `van-nav-bar`（替代 AppHeader 或增强 AppHeader） |
| 空态 | `van-empty` |
| 加载 | `van-loading` |
| 会话列表 | `van-cell-group` + `van-swipe-cell`（左滑删除可选） |
| 输入 | 保留 `van-field` + `van-button`，外层 `van-action-bar` 或 fixed footer |
| 侧栏 | `van-popup` + `van-nav-bar` title |

消息气泡可保留 Tailwind 卡片样式（品牌 chat UI），但 loading/empty/list 必须 Vant。

### 5. AppHeader safe-area

**选择**：为 `AppHeader.vue` 增加 `padding-top: env(safe-area-inset-top)`，返回按钮最小 44px 触控区。

**文件**：`AppHeader.vue`

### 6. 全局扫雷清单（实现阶段逐项验收）

- `HomeView.vue`：预算进度条改用 `van-progress`
- `ProfileView.vue`：隐私锁 popup 加 `.safe-bottom`
- `AiQuickAsk.vue`：增加发送按钮，不仅依赖 Enter
- `index.css`：导出 `.safe-top` / `.safe-bottom` 别名，文档化用法

### 7. OpenSpec config.yaml

在 `context` 技术栈行补充：`Vant 4`（`unplugin-vue-components` + `@vant/auto-import-resolver` 按需引入）。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 子路由 Tab 归属主观（budget 归 profile 还是无高亮） | router `meta.tab` 显式配置 |
| `100dvh` 旧浏览器不支持 | Tailwind 回退 `100vh` |
| 改 TabBar 影响所有页面 | 375px 手动回归 5 个 Tab + 子页 |

## Migration Plan

1. 更新 config.yaml 与样式工具类
2. 修 MainLayout + router meta
3. 重写 AiAssistantView 布局
4. 全局扫雷
5. `npm run build` + 375px 视口手动验收

## Open Questions

- `/charts`、`/report` 从首页进入时 Tab 高亮首页还是无高亮 — 建议 `meta.tab: '/'`
