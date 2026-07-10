## Context

前端为 Vue 3 + Vite + Pinia + Tailwind CSS 的移动端 H5 记账应用。当前 UI 层无第三方组件库：

- 布局：`frontend/src/layouts/MainLayout.vue` 手写底部 Tab（emoji + Tailwind）
- 表单：各 view 使用 `.input-field`、`.btn-primary` 等 Tailwind 组件类（定义于 `frontend/src/styles/index.css`）
- 反馈：错误文案 inline 显示，无统一 Toast/Dialog
- 主题色：`primary: #36B37E`（`frontend/tailwind.config.js`），已配置 `viewport-fit=cover` 与 safe-area

用户在真机上遇到显示与兼容性问题，需要引入经过移动端验证的组件库，同时保留现有 Tailwind 布局与品牌色。

## Goals / Non-Goals

**Goals:**

- 接入 Vant 4，覆盖导航、表单、反馈、列表等高频交互
- 主题与现有 `#36B37E` 主色、圆角风格对齐
- 按需引入，控制 bundle 体积
- 分批迁移 10 个 view + 2 个 component，优先登录与主布局
- 深浅色模式下 Vant 组件可读性可接受（Vant 4 支持 CSS 变量覆盖）

**Non-Goals:**

- 不替换 Chart.js / vue-chartjs 图表区域
- 不引入 NutUI、Varlet 等第二套库
- 不重构 Pinia / API 层
- 不要求一次性重写所有 Tailwind 卡片布局

## Decisions

### 1. 组件库选型：Vant 4

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **Vant 4** | Vue 3 原生；80+ 移动组件；中文文档完善；有赞大规模生产验证；ConfigProvider 主题 | 默认风格需定制；深色需 CSS 变量覆盖 | **选用** |
| NutUI 4 | 京东出品，Vue 3 支持好 | 社区体量略小于 Vant；与现有绿色主题定制工作量相当 | 备选 |
| Varlet | Material 风格，Vue 3 | 组件数量与 H5 场景覆盖少于 Vant | 不选 |
| 继续纯 Tailwind | 零依赖 | 无法系统性解决触控、键盘、PullRefresh 等移动问题 | 不选 |

**依赖版本（实施时以 npm latest 为准）：**

- `vant@^4`
- `unplugin-vue-components`
- `@vant/auto-import-resolver`

### 2. 引入方式：按需自动导入

在 `frontend/vite.config.ts` 配置：

```typescript
import Components from 'unplugin-vue-components/vite';
import { VantResolver } from '@vant/auto-import-resolver';

plugins: [
  vue(),
  Components({ resolvers: [VantResolver()] }),
]
```

`frontend/src/main.ts` 仅全局引入基础样式：

```typescript
import 'vant/lib/index.css'; // 或按需 style import，由 resolver 处理
```

函数式组件（Toast、Dialog、Notify）在 `main.ts` 注册或通过按需 import 使用。

### 3. 主题定制

通过 CSS 变量覆盖 Vant 默认绿色，对齐 Tailwind `primary`：

| 变量 | 值 | 说明 |
|------|-----|------|
| `--van-primary-color` | `#36B37E` | 主色 |
| `--van-danger-color` | `#F53F3F` | 对齐 Tailwind danger |
| `--van-warning-color` | `#FF8C38` | 对齐 Tailwind warning |
| `--van-radius-md` | `8px` | 对齐 `rounded-btn` |
| `--van-radius-lg` | `12px` | 对齐 `rounded-card` |

变量写入 `frontend/src/styles/vant-theme.css`，在 `index.css` 末尾 `@import`。

深色模式：在 `.dark` 选择器下覆盖 `--van-background`、`--van-text-color` 等，与 `bg-bg-dark` 协调。

### 4. Tailwind 与 Vant 共存策略

| 场景 | 方案 |
|------|------|
| 页面容器、间距、渐变卡片 | 保留 Tailwind（`.page-container`、`.card`） |
| 表单输入、按钮、开关 | 迁移为 `van-field`、`van-button`、`van-switch` |
| 底部导航 | `van-tabbar` + `van-tabbar-item`，保留中间「记账」凸起样式（slot 自定义 icon） |
| 列表、单元格 | `van-cell`、`van-cell-group` |
| 加载/空态 | `van-loading`、`van-empty` |
| 操作反馈 | `showToast`、`showDialog`、`showConfirmDialog` |
| 下拉刷新（Transactions） | `van-pull-refresh`（可选，第二阶段） |

逐步废弃但暂不删除 `.input-field` / `.btn-primary`，待全部页面迁移后再清理 `index.css` 中对应 `@layer components` 规则。

### 5. 页面迁移优先级

| 阶段 | 文件 | 主要 Vant 组件 |
|------|------|----------------|
| P0 基础设施 | `main.ts`, `vite.config.ts`, `styles/vant-theme.css`, `layouts/MainLayout.vue` | Tabbar, ConfigProvider |
| P1 认证 | `views/LoginView.vue` | Field, Button, Checkbox, Tabs |
| P2 核心记账 | `views/AddTransactionView.vue`, `views/TransactionsView.vue` | Field, Picker, Popup, Cell, Empty, Loading |
| P3 其余页面 | Home, Budget, Categories, Charts, Profile, Family, Report + components | Cell, Tag, Progress, Dialog, Toast |
| P4 清理 | `styles/index.css` | 移除未使用的 legacy 组件类 |

### 6. 文件路径清单

```
frontend/
├── package.json                          # 新增依赖
├── vite.config.ts                        # unplugin-vue-components
├── src/
│   ├── main.ts                           # Vant 样式 + 可选 ConfigProvider
│   ├── styles/
│   │   ├── index.css                     # 保留 Tailwind；import vant-theme
│   │   └── vant-theme.css                # 新建：CSS 变量
│   ├── layouts/MainLayout.vue            # van-tabbar
│   ├── views/*.vue                       # 分批迁移（10 个）
│   └── components/BudgetProgress.vue     # 可选 van-progress
│       components/RiskBadge.vue          # 可选 van-tag
```

## Risks / Trade-offs

- **[Risk] Vant 默认样式与自定义卡片视觉冲突** → 卡片区域继续用 Tailwind；Vant 仅负责交互控件；通过 CSS 变量统一主色
- **[Risk] 深色模式部分组件对比度不足** → 在 `.dark` 下补充变量；Profile 等页优先验收
- **[Risk] bundle 体积增加** → 按需 resolver；避免 `app.use(Vant)` 全量注册
- **[Trade-off] 迁移分阶段，短期内 Tailwind 类与 Vant 混用** → tasks 按 P0–P4 顺序，每阶段可独立验收
- **[Trade-off] emoji Tab 图标** → 第一阶段保留 emoji；后续可换 `@vant/icons` 或 SVG

## Migration Plan

1. 安装依赖并配置 Vite 按需引入 + 主题变量
2. 迁移 MainLayout TabBar 与 LoginView 表单（用户首屏体验）
3. 按 P2–P3 迁移业务页面，每页完成后在 iOS Safari / Android Chrome 真机或 DevTools 移动模式抽检
4. P4 清理 legacy CSS 类
5. **回滚**：移除 vant 依赖与 vite 插件配置，恢复 git 中 view 文件即可（无数据迁移）

## Open Questions

- 是否在根组件包裹 `van-config-provider` 以统一主题（推荐：是）
- Charts 页是否使用 Vant `van-tabs` 切换图表类型（tasks 中按页面实际需要决定）
- 是否需要 `@vant/touch-emulator` 仅在 dev 使用（桌面调试移动组件，可选）
