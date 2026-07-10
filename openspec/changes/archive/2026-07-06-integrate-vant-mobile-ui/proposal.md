## Why

前端以移动端 H5 为主，当前页面与组件几乎全部依赖 Tailwind 手写样式（`.input-field`、`.btn-primary`、底部 Tab 等），在真机上容易出现触控区域过小、安全区适配不一致、表单键盘遮挡、加载/反馈体验不统一等兼容与显示问题。引入成熟的移动端 Vue 3 组件库可一次性获得经过大量设备验证的交互与布局能力，并减少后续 AI 生成页面在移动端的返工。

## What Changes

- 选型并接入 **Vant 4**（Vue 3 移动端组件库，组件覆盖表单、导航、反馈、列表等 H5 常见场景）
- 在 `frontend/` 配置按需引入（`unplugin-vue-components` + `@vant/auto-import-resolver`）与主题变量，使主色 `#36B37E` 与现有 Tailwind 品牌色一致
- 将全局布局（底部 TabBar）、登录/注册表单、通用反馈（Toast/Dialog/Loading）迁移为 Vant 组件
- 分批迁移各业务页面中的原生 `<input>`、`<button>`、列表与空态/加载态为 Vant 等价组件
- 保留 Tailwind 用于页面布局与自定义卡片样式，与 Vant 组件层叠共存（非替换技术栈）
- 补充移动端 UI 使用约定（何时用 Vant、何时保留 Tailwind 工具类）
- **Non-Goals**：不重写 Chart.js 图表逻辑；不引入第二套 UI 库；不改变后端 API

## Capabilities

### New Capabilities

- `frontend-mobile-ui`：定义移动端 H5 组件库接入、主题定制、页面迁移范围及交互一致性要求

### Modified Capabilities

- （无）— 现有 `openspec/specs/` 未覆盖前端 UI 层需求变更

## Impact

- **frontend/**：
  - `package.json` — 新增 `vant`、`@vant/auto-import-resolver`、`unplugin-vue-components` 等依赖
  - `vite.config.ts` — 配置组件自动按需解析
  - `src/main.ts` — 引入 Vant 样式与 ConfigProvider 主题（可选全局 Toast/Dialog 函数）
  - `src/styles/` — 调整与 Vant 共存的 CSS 变量/覆盖样式
  - `src/layouts/MainLayout.vue` — 底部导航改为 `van-tabbar`
  - `src/views/*.vue`、`src/components/*.vue` — 分批替换手写表单与反馈组件
- **backend/**、**database/**：无变更
