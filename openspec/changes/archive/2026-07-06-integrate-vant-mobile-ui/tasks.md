## 1. 依赖与构建配置（frontend/）

- [x] 1.1 在 `frontend/package.json` 安装 `vant`、`unplugin-vue-components`、`@vant/auto-import-resolver`
- [x] 1.2 在 `frontend/vite.config.ts` 配置 `Components({ resolvers: [VantResolver()] })` 按需解析
- [x] 1.3 在 `frontend/src/main.ts` 引入 Vant 基础样式；注册 Toast/Dialog 等函数式组件（若 resolver 未自动覆盖）
- [x] 1.4 新建 `frontend/src/styles/vant-theme.css`，设置 `--van-primary-color` 等变量对齐 Tailwind 色板，并在 `index.css` 引入
- [x] 1.5 在 `App.vue` 或根布局包裹 `van-config-provider`，统一主题变量
- [x] 1.6 运行 `npm run build`（frontend）验证构建与类型检查通过

## 2. 全局布局（frontend/src/layouts/）

- [x] 2.1 将 `MainLayout.vue` 底部导航改为 `van-tabbar` + `van-tabbar-item`，绑定 vue-router 当前路由
- [x] 2.2 保留「记账」Tab 凸起样式与安全区 `safe-bottom` padding
- [x] 2.3 调整 `page-container` 底部 padding，避免内容被 TabBar 遮挡

## 3. 认证页（frontend/src/views/LoginView.vue）

- [x] 3.1 登录/注册切换改为 `van-tabs` 或保留现有切换并迁移为 Vant 风格按钮组
- [x] 3.2 账号、密码、昵称字段改为 `van-field`；协议勾选改为 `van-checkbox`
- [x] 3.3 提交按钮改为 `van-button`，请求期间 `loading`；错误用 Toast 或 Field 展示
- [x] 3.4 在 375px 视口下验证表单布局与键盘弹起体验

## 4. 核心记账页（frontend/src/views/）

- [x] 4.1 `AddTransactionView.vue`：金额/备注/分类等输入改为 Field、Picker、Popup 等 Vant 组件
- [x] 4.2 `TransactionsView.vue`：列表改为 Cell/List；空态用 `van-empty`；加载用 `van-loading`
- [x] 4.3 保存/删除操作使用 Toast 与 ConfirmDialog 反馈

## 5. 其余业务页（frontend/src/views/）

- [x] 5.1 `HomeView.vue`：加载态与列表区域使用 Vant Loading/Cell（保留 Tailwind 预算卡片）
- [x] 5.2 `BudgetView.vue`：表单与进度展示迁移 Field、Button、Progress
- [x] 5.3 `CategoriesView.vue`：分类列表与编辑弹窗迁移 Cell、Dialog、Field
- [x] 5.4 `ProfileView.vue`：设置项迁移 CellGroup；退出登录用 ConfirmDialog
- [x] 5.5 `FamilyView.vue`：成员列表与邀请表单迁移 Cell、Field、Button
- [x] 5.6 `ReportView.vue`：筛选与导出操作迁移 Button、ActionSheet 或 Popup（按需）
- [x] 5.7 `ChartsView.vue`：Tab 切换可选 `van-tabs`；保留 Chart.js 画布区域

## 6. 共享组件与样式清理（frontend/src/）

- [x] 6.1 评估 `BudgetProgress.vue`、`RiskBadge.vue` 是否改用 `van-progress` / `van-tag`
- [x] 6.2 在 `.dark` 下补充 Vant CSS 变量，修复深色模式对比度问题
- [x] 6.3 确认全部 10 个 view 无主要原生 input/button 后，从 `styles/index.css` 移除未使用的 `.input-field`、`.btn-primary` 等 legacy 类
- [x] 6.4 在 README.md 补充「移动端 UI：Vant + Tailwind 共存」简要说明（可选）

## 7. 验收

- [x] 7.1 移动 DevTools（375×812）逐页检查：无横向溢出、TabBar 正常、表单可提交
- [x] 7.2 验证登录 → 首页 → 记账 → 账单主流程 API 行为与迁移前一致
- [x] 7.3 深色模式下抽检 Login、Profile、Transactions 三页可读性
