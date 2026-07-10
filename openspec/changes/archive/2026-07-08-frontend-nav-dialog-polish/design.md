## Context

项目已接入 Vant 4，但确认交互仍混用 `showConfirmDialog`（函数式）与局部 `van-dialog`（声明式）。AI 助手会话删除曾改为可见按钮，用户希望恢复左滑删除。二级页（`/categories`、`/family`、`/budget`、`/charts`、`/report`）有 `AppHeader` 但未启用 `showBack`。AI 模型设置在 `ProfileView` 内联展示，DeepSeek Key 字段 `placeholder="sk-..."` 叠加浏览器 autofill 易被误认为已配置。

## Goals / Non-Goals

**Goals:**

- 全站 destructive/确认操作统一 `van-dialog`（声明式，模板可见）
- AI 会话 `van-swipe-cell` 左滑删除 + dialog 确认
- 二级页统一返回（`meta.back` 指向 Tab 父页或 `router.back()`）
- AI 模型设置独立页，教程弹窗化，Key 输入框零默认值

**Non-Goals:**

- 改造 `van-popup` 表单（隐私锁等）为 dialog — 底部 sheet 仍用 popup
- 后端 BYOK API 变更
- 全站 AppHeader 替换为 `van-nav-bar`（本变更仅补 back）

## Decisions

### 1. 可复用确认 Dialog 组件

**选择**：新增 `frontend/src/components/AppConfirmDialog.vue` + `useAppConfirm()` composable：

```typescript
const { confirm, dialogProps } = useAppConfirm();
await confirm({ title, message }); // resolves on confirm, rejects on cancel
```

内部渲染单个 `van-dialog`，各页面挂载一次或在 `MainLayout`/`App.vue` 全局挂载。

**理由**：避免每页重复 dialog 模板，又满足「都用 van-dialog」而非函数式 API。

**文件**：`AppConfirmDialog.vue`、`composables/useAppConfirm.ts`；逐步替换 `useVantFeedback.vantConfirm`。

### 2. AI 会话左滑删除

恢复 `van-swipe-cell`，右侧 `van-button type="danger" text="删除"`，点击触发 `useAppConfirm` → 删除 API。

**文件**：`AiAssistantView.vue`

### 3. 子页返回导航

**选择**：路由 `meta.back: string` 指定返回 path；`AppHeader` 增加默认 `@back` 处理：

```vue
<AppHeader title="类目管理" show-back @back="router.push(route.meta.back)" />
```

| 路由 | meta.back |
|------|-----------|
| `/categories` | `/profile` |
| `/budget` | `/profile` |
| `/family` | `/profile` |
| `/report` | `/` |
| `/charts` | `/` |
| `/profile/ai-settings` | `/profile` |

预算页等亦补 `show-back`（当前无返回按钮）。

可选：封装 `SubPageHeader.vue` 自动读 `meta.back`。

**文件**：`router/index.ts`、各二级 view、`AppHeader.vue`（emit back 或 props `backTo`）

### 4. AI 模型设置二级页

**选择**：

- 新建 `AiSettingsView.vue`，路由 `/profile/ai-settings`，`meta: { tab: '/profile', back: '/profile' }`
- `ProfileView` 移除内联 AI 卡片，改为 `van-cell title="🤖 AI 模型设置" is-link to="/profile/ai-settings"`
- 教程：`van-cell`「查看接入教程」→ `showGuideDialog`，`van-dialog` 内展示教程要点（fetch 或静态 markdown 摘要）；不打开外部 md 链接
- Key 字段：`autocomplete="off"`、`name="deepseek-api-key-new"`；`placeholder="粘贴 DeepSeek API Key"`；`deepseekKey` 初始 `''`；已配置时上方显示 `keyHint` 标签，输入框仍为空待更新

**文件**：`AiSettingsView.vue`、`ProfileView.vue`、`router/index.ts`

### 5. 迁移范围（showConfirmDialog → useAppConfirm）

- `TransactionsView` 删除账单
- `BudgetView` 重置预算
- `ProfileView` 退出登录
- `CategoriesView` 删除类目/规则
- `FamilyView` 移除成员
- `AiAssistantView` 删除会话（已有 van-dialog，并入统一 composable）

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 全局 confirm composable 多实例 | 单例 dialog 挂 App.vue |
| 教程 dialog 内容过长 | 可滚动区域 + 链接「打开完整文档」可选 |
| 浏览器仍 autofill Key | `autocomplete="new-password"` + readonly on focus trick 若仍需要 |

## Migration Plan

1. 实现 `AppConfirmDialog` + `useAppConfirm`
2. 路由 meta.back + 二级页 AppHeader showBack
3. AiSettingsView + Profile 入口调整
4. 迁移各页 confirm + AI 会话 swipe
5. 删除或 deprecate `vantConfirm` / 直接 `showConfirmDialog` 引用

## Open Questions

- 教程 dialog 是否内嵌 fetch `/docs/guides/deepseek-byok-setup.md` — 首版用组件内静态摘要 + 可选 fetch
