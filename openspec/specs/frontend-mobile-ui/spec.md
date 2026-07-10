# frontend-mobile-ui

## Purpose

定义移动端 H5 前端 Vant 4 组件库接入、主题定制、页面迁移范围及与 Tailwind CSS 共存要求，确保移动交互一致且不影响后端 API。

## Requirements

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

### Requirement: 表单与反馈组件统一

已迁移页面 SHALL 使用 Vant 表单与反馈组件替代原生 `<input>`、`<button>` 及 inline 错误展示：

- 文本输入：`van-field`
- 主操作按钮：`van-button`
- 成功/失败提示：`showToast`
- 确认操作：`van-dialog`（声明式）或项目统一的 `AppConfirmDialog` 封装，MUST NOT 使用 `showConfirmDialog` 函数式 API
- 加载态：`van-loading` 或按钮 `loading` 属性

#### Scenario: 登录表单迁移

- **WHEN** 用户在 `LoginView` 提交登录或注册
- **THEN** 账号、密码字段使用 `van-field`
- **AND** 提交按钮使用 `van-button` 且请求期间显示 loading
- **AND** 失败时通过 Toast 或 Field 错误提示展示错误信息

#### Scenario: 操作成功反馈

- **WHEN** 用户在已迁移页面完成保存类操作且 API 返回成功
- **THEN** 系统通过 Toast 给出成功反馈（若该页面原有成功提示则保持等价体验）

#### Scenario: destructive 确认统一 van-dialog

- **WHEN** 用户触发删除账单、删除会话、退出登录等需确认的操作
- **THEN** 系统 SHALL 通过声明式 `van-dialog`（或 `AppConfirmDialog`）展示确认框
- **AND** MUST NOT 调用 `showConfirmDialog()` 函数式 API

### Requirement: 二级页返回导航

从 Tab 页进入的二级路由（如 `/categories`、`/budget`、`/family`、`/charts`、`/report`、`/profile/ai-settings`）SHALL 在顶栏展示返回按钮，点击后导航至路由 `meta.back` 指定路径（或等价父 Tab 页）。

#### Scenario: 从个人中心进入类目管理

- **WHEN** 用户在 `/categories` 点击顶栏返回
- **THEN** 系统 SHALL 导航至 `/profile`

#### Scenario: 从首页进入报表

- **WHEN** 用户在 `/charts` 点击顶栏返回
- **THEN** 系统 SHALL 导航至 `/`

#### Scenario: Tab 根页无返回按钮

- **WHEN** 用户位于 Tab 根页（`/`、`/transactions`、`/add`、`/ai`、`/profile`）
- **THEN** 顶栏 SHALL NOT 显示返回按钮（除非页面自身业务需要）

### Requirement: 样式编写约定文档

前端 SHALL 提供 `frontend/STYLES.md`，说明 Vant 4 与 Tailwind CSS 3.x 共存规则：标准 `@tailwind` 入口、wrapper 优先、Vant 根节点可用 `!` 前缀、主题用 CSS 变量、teleport 浮层例外。

#### Scenario: 文档可被实现者查阅

- **WHEN** 实现者打开 `frontend/STYLES.md`
- **THEN** 文档包含上述约定
- **AND** 与 `openspec/config.yaml` 中「样式优先 Tailwind、交互优先 Vant」描述一致

### Requirement: Tailwind 布局层保留

页面级布局与自定义卡片样式 SHALL 继续使用 Tailwind CSS（如 `.page-container`、`.card`、间距与渐变），Vant 负责交互控件而非取代全部样式系统。与 Vant 组件样式冲突时 SHALL 优先使用外层 wrapper 或 `!` 前缀 utility；组件外观定制 SHOULD 使用 `vant-theme.css` CSS 变量。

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
- `AiAssistantView.vue`

#### Scenario: 迁移完成可验收

- **WHEN** 实现者完成本变更全部 tasks
- **THEN** 上述 11 个 view 均不再依赖原生 `<input>` 与 `<button>` 作为主要交互控件（图表画布等第三方区域除外）
- **AND** 在宽度 375px 移动视口下无横向滚动条溢出（除表格/图表 intentional 区域外）

### Requirement: AppHeader 安全区适配

`frontend/src/components/AppHeader.vue` SHALL 适配顶部安全区（`env(safe-area-inset-top)`），返回/操作按钮触控区域 SHALL 不小于 44×44 CSS 像素。

#### Scenario: 刘海屏顶栏不遮挡

- **WHEN** 用户在带刘海/灵动岛的设备打开含 AppHeader 的页面
- **THEN** 标题与按钮 SHALL 位于安全区下方，不被系统状态栏遮挡

### Requirement: FamilyView 家庭名称编辑

`FamilyView.vue` SHALL 为家庭管理员提供名称编辑能力，使用 Vant `van-dialog` 与 `van-field`，风格与 `CategoriesView` 等页面一致。邀请码复制按钮 SHALL 保持可用。

#### Scenario: 编辑对话框移动端可用

- **WHEN** 管理员打开家庭名称编辑
- **THEN** 对话框 SHALL 在 375px 视口下完整可见
- **AND** 主操作按钮触控区域 SHALL 不小于 44×44 CSS 像素

### Requirement: HomeView Dashboard 写操作后即时刷新

`HomeView.vue` SHALL 在 dashboard 缓存因 AI 写操作失效后自动重新加载数据。刷新 SHALL 不遮挡整页（首屏 loading 除外），仅更新统计卡片与类目列表。

#### Scenario: 同页静默刷新

- **WHEN** 用户在首页 AiQuickAsk 完成成功记账
- **THEN** 页面 SHALL 不出现全屏 loading
- **AND** 今日支出等数字 SHALL 更新为新值

### Requirement: OpenSpec 上下文包含 Vant 4

`openspec/config.yaml` 项目 context SHALL 在前端技术栈中明确列出 Vant 4 及按需自动导入约定（`unplugin-vue-components` + `@vant/auto-import-resolver`）。

#### Scenario: 后续变更可见 Vant 约束

- **WHEN** 执行 openspec propose/design 生成 artifact
- **THEN** 注入的 context SHALL 包含 Vant 4 作为前端 UI 组件库

### Requirement: 后端与 API 无变更

本能力 SHALL 仅影响 `frontend/`，MUST NOT 修改 backend API 契约或 database schema。

#### Scenario: API 行为不变

- **WHEN** 用户完成 Vant 迁移后执行登录、记账、查账单
- **THEN** 请求路径、请求体与响应结构与迁移前一致

### Requirement: 自定义类目编辑与删除

`CategoriesView.vue` SHALL 对用户自定义类目（`is_system=0`）提供编辑与删除能力，调用已有 `PUT /api/categories/:id` 与 `DELETE /api/categories/:id`。系统预设类目 MUST NOT 展示删改操作。

编辑 SHALL 支持修改名称、图标、颜色。删除前 SHALL 经确认对话框（`vantConfirm` 或 `van-dialog`）。

自定义类目无论为一级分组（`parent_id=null`）或二级叶子类目，SHALL 均具备删改入口（如一级卡片操作按钮、二级 `van-swipe-cell` 左滑）。

#### Scenario: 编辑自定义类目

- **WHEN** 用户点击某自定义类目的「编辑」并修改名称后保存
- **THEN** 系统 SHALL 调用 PUT API 更新
- **AND** 列表 SHALL 刷新显示新名称

#### Scenario: 删除自定义二级类目

- **WHEN** 用户左滑自定义二级类目并确认删除
- **THEN** 系统 SHALL 调用 DELETE API
- **AND** 该类目 SHALL 从列表消失

#### Scenario: 删除自定义一级分组

- **WHEN** 用户删除无 `is_system` 标记的顶级自定义分组
- **THEN** 系统 SHALL 允许删除（若后端无关联交易约束）
- **AND** 系统类目分组 SHALL 不可删除

#### Scenario: 系统类目不可删改

- **WHEN** 用户查看系统预设类目
- **THEN** SHALL NOT 显示编辑或删除入口

#### Scenario: 新增类目可选父分组

- **WHEN** 用户新增自定义类目
- **THEN** 表单 SHALL 允许选择所属一级分组（parentId）
- **AND** 创建后 SHALL 显示在对应分组下

### Requirement: van-swipe-cell 右滑删除视觉

所有使用 `van-swipe-cell` 左滑删除的页面（含 `TransactionsView`、`CategoriesView`、`AiAssistantView` 会话列表）SHALL 在用户未滑动时完全隐藏右侧删除按钮，MUST NOT 露出红色边线或删除区背景；用户左滑后 SHALL 完整展示可点击的 danger 删除按钮（非空白或不可见）。

实现 MUST NOT 对 `.van-swipe-cell__wrapper` 设置 `overflow: hidden` 导致右滑操作区被裁切不可见；SHOULD 使用 `right-width` 属性、列表外层 `overflow-hidden` 圆角裁剪，以及 danger 按钮样式确保深浅色模式下可见。

#### Scenario: 账单列表默认态

- **WHEN** 用户查看账单列表且未对任一行执行左滑
- **THEN** 每行右侧 SHALL NOT 可见红色删除条或边线

#### Scenario: 左滑后显示删除

- **WHEN** 用户对账单行左滑
- **THEN** 右侧 SHALL 展示红色「删除」按钮且文字/背景可见可点

#### Scenario: 深色模式下删除按钮可见

- **WHEN** 用户在深色模式左滑删除
- **THEN** danger 按钮 SHALL 保持可辨识的红色背景与白色文字
