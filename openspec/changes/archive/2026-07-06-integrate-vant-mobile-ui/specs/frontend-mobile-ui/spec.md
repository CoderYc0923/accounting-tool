# frontend-mobile-ui

## ADDED Requirements

### Requirement: Vant 4 按需接入

前端 SHALL 通过 Vant 4 提供移动端 H5 UI 组件，并使用 `unplugin-vue-components` 与 `@vant/auto-import-resolver` 实现按需自动导入，MUST NOT 全量注册整个 Vant 插件。

#### Scenario: 构建产物仅包含已用组件

- **WHEN** 执行 `npm run build`（frontend）
- **THEN** 构建成功且无 TypeScript 错误
- **AND** 未在页面中使用的 Vant 组件不会导致全库打包

#### Scenario: 开发环境组件可用

- **WHEN** 开发者在 `npm run dev` 下打开任意已迁移页面
- **THEN** Vant 组件正常渲染且无需手动 import 组件注册

### Requirement: 主题与品牌色一致

前端 SHALL 通过 CSS 变量将 Vant 主色配置为 `#36B37E`，并与 `frontend/tailwind.config.js` 中 `primary`、`danger`、`warning` 色值保持一致。

#### Scenario: 主色按钮与链接

- **WHEN** 用户查看含 `van-button` type 为 primary 的页面
- **THEN** 按钮主色为 `#36B37E`（与 Tailwind `text-primary` / `bg-primary` 视觉一致）

#### Scenario: 深色模式可读

- **WHEN** 用户启用深色模式（`html` 或 `body` 带 `dark` class）
- **THEN** Vant 表单与 TabBar 背景/文字对比度足够阅读
- **AND** 不出现大面积默认白色底与深色页面背景冲突

### Requirement: 全局导航使用 Vant TabBar

主布局 `frontend/src/layouts/MainLayout.vue` SHALL 使用 `van-tabbar` 实现底部五栏导航（首页、账单、记账、报表、我的），并 MUST 保留安全区底部 padding（`safe-area-inset-bottom`）。

#### Scenario: Tab 路由切换

- **WHEN** 用户点击底部任一 Tab
- **THEN** 路由跳转到对应 path
- **AND** 当前 Tab 呈激活态（高亮主色）

#### Scenario: 记账 Tab 突出显示

- **WHEN** 用户查看底部导航
- **THEN** 「记账」Tab 相对其他 Tab 视觉突出（凸起或放大，与迁移前意图一致）

### Requirement: 表单与反馈组件统一

已迁移页面 SHALL 使用 Vant 表单与反馈组件替代原生 `<input>`、`<button>` 及 inline 错误展示：

- 文本输入：`van-field`
- 主操作按钮：`van-button`
- 成功/失败提示：`showToast`
- 确认操作：`showDialog` 或 `showConfirmDialog`
- 加载态：`van-loading` 或按钮 `loading` 属性

#### Scenario: 登录表单迁移

- **WHEN** 用户在 `LoginView` 提交登录或注册
- **THEN** 账号、密码字段使用 `van-field`
- **AND** 提交按钮使用 `van-button` 且请求期间显示 loading
- **AND** 失败时通过 Toast 或 Field 错误提示展示错误信息

#### Scenario: 操作成功反馈

- **WHEN** 用户在已迁移页面完成保存类操作且 API 返回成功
- **THEN** 系统通过 Toast 给出成功反馈（若该页面原有成功提示则保持等价体验）

### Requirement: Tailwind 布局层保留

页面级布局与自定义卡片样式 SHALL 继续使用 Tailwind CSS（如 `.page-container`、`.card`、间距与渐变），Vant 负责交互控件而非取代全部样式系统。

#### Scenario: 首页预算卡片

- **WHEN** 用户打开首页 Dashboard
- **THEN** 预算渐变卡片等自定义布局仍由 Tailwind 类实现
- **AND** 列表/加载等交互控件可使用 Vant 组件

### Requirement: 页面迁移覆盖范围

以下前端页面 MUST 在实现阶段完成 Vant 迁移（表单、列表、反馈、加载/空态中至少一项替换为 Vant）：

- `LoginView.vue`
- `AddTransactionView.vue`
- `TransactionsView.vue`
- `HomeView.vue`
- `BudgetView.vue`
- `CategoriesView.vue`
- `ProfileView.vue`
- `FamilyView.vue`
- `ReportView.vue`
- `ChartsView.vue`

#### Scenario: 迁移完成可验收

- **WHEN** 实现者完成本变更全部 tasks
- **THEN** 上述 10 个 view 均不再依赖原生 `<input>` 与 `<button>` 作为主要交互控件（图表画布等第三方区域除外）
- **AND** 在宽度 375px 移动视口下无横向滚动条溢出（除表格/图表 intentional 区域外）

### Requirement: 后端与 API 无变更

本能力 SHALL 仅影响 `frontend/`，MUST NOT 修改 backend API 契约或 database schema。

#### Scenario: API 行为不变

- **WHEN** 用户完成 Vant 迁移后执行登录、记账、查账单
- **THEN** 请求路径、请求体与响应结构与迁移前一致
