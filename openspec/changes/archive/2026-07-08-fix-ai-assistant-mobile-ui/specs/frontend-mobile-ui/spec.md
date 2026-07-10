## MODIFIED Requirements

### Requirement: 全局导航使用 Vant TabBar

主布局 `frontend/src/layouts/MainLayout.vue` SHALL 使用 `van-tabbar` 实现底部五栏导航（首页、账单、记账、AI 助手、我的），并 MUST 保留安全区底部 padding（`safe-area-inset-bottom`）。当前激活 Tab SHALL 与当前路由一致；子路由 MUST 通过 `meta.tab` 或等价映射归属到对应 Tab，MUST NOT 在无匹配时错误回退高亮首页。

#### Scenario: Tab 路由切换

- **WHEN** 用户点击底部任一 Tab
- **THEN** 路由跳转到对应 path
- **AND** 当前 Tab 呈激活态（高亮主色）

#### Scenario: 记账 Tab 突出显示

- **WHEN** 用户查看底部导航
- **THEN** 「记账」Tab 相对其他 Tab 视觉突出（凸起或放大，与迁移前意图一致）

#### Scenario: AI 助手 Tab 可访问

- **WHEN** 用户点击「AI 助手」Tab
- **THEN** 路由 SHALL 导航至 `/ai` 并渲染 `AiAssistantView`
- **AND** AI Tab 呈激活态

#### Scenario: 子页面 Tab 归属

- **WHEN** 用户位于 `/budget` 或 `/family`（从「我的」进入的子页）
- **THEN** 底部 TabBar SHALL 高亮「我的」而非「首页」

#### Scenario: AI 页 Tab 高亮

- **WHEN** 用户位于 `/ai`
- **THEN** 底部 TabBar SHALL 高亮「AI 助手」Tab

## ADDED Requirements

### Requirement: AppHeader 安全区适配

`frontend/src/components/AppHeader.vue` SHALL 适配顶部安全区（`env(safe-area-inset-top)`），返回/操作按钮触控区域 SHALL 不小于 44×44 CSS 像素。

#### Scenario: 刘海屏顶栏不遮挡

- **WHEN** 用户在带刘海/灵动岛的设备打开含 AppHeader 的页面
- **THEN** 标题与按钮 SHALL 位于安全区下方，不被系统状态栏遮挡

### Requirement: OpenSpec 上下文包含 Vant 4

`openspec/config.yaml` 项目 context SHALL 在前端技术栈中明确列出 Vant 4 及按需自动导入约定（`unplugin-vue-components` + `@vant/auto-import-resolver`）。

#### Scenario: 后续变更可见 Vant 约束

- **WHEN** 执行 openspec propose/design 生成 artifact
- **THEN** 注入的 context SHALL 包含 Vant 4 作为前端 UI 组件库

## MODIFIED Requirements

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
- `AiAssistantView.vue`

#### Scenario: 迁移完成可验收

- **WHEN** 实现者完成本变更全部 tasks
- **THEN** 上述 11 个 view 均不再依赖原生 `<input>` 与 `<button>` 作为主要交互控件（图表画布等第三方区域除外）
- **AND** 在宽度 375px 移动视口下无横向滚动条溢出（除表格/图表 intentional 区域外）
