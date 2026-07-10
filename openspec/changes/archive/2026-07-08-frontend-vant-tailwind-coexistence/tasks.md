## 1. 层叠策略配置（frontend/）

- [x] 1.1 在 `frontend/tailwind.config.js` 添加 `important: '#app'`，确认 `content` 路径不变
- [x] 1.2 在 `frontend/src/styles/index.css` 顶部声明 `@layer vant, tailwind-base, tailwind-components, tailwind-utilities`，并将 `@tailwind base/components/utilities` 分别改为带 `layer()` 的写法
- [x] 1.3 在 `@layer base` 末尾添加 Vant 兼容规则（`.van-button`、`.van-field__control` 的 `font: inherit` 等最小修复）

## 2. 编写约定文档（frontend/）

- [x] 2.1 新建 `frontend/STYLES.md`：wrapper 优先、CSS 变量主题、`#app` 内避免 `!`、teleport 浮层例外四条约定
- [x] 2.2 在 `frontend/README.md` 或项目 README 前端章节增加指向 `STYLES.md` 的链接（若 README 已有前端说明）

## 3. 清理冗余 `!` 类（frontend/src/views/）

- [x] 3.1 移除 `LoginView.vue` 中仅用于间距/内边距的 `!` 类（如 `!p-0`、`!mt-4`），必要时改为外层 wrapper
- [x] 3.2 移除 `ProfileView.vue`、`HomeView.vue` 中的冗余 `!` 类
- [x] 3.3 移除 `BudgetView.vue`、`ReportView.vue`、`AddTransactionView.vue`、`AiSettingsView.vue` 中的冗余 `!` 类

## 4. 验收（frontend/）

- [x] 4.1 执行 `npm run build`（frontend）确认无 TS/PostCSS 错误
- [x] 4.2 375px 视口 spot-check：Login、Home、Profile、AI 助手、Budget — primary 按钮与 field 可读，间距类生效
- [x] 4.3 深色模式下 TabBar、表单、Dialog 无大面积白底冲突
