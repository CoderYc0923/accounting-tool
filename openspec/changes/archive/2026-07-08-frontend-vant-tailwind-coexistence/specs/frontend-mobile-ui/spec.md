## ADDED Requirements

### Requirement: Vant 与 Tailwind 样式层叠策略

前端 SHALL 在 `frontend/tailwind.config.js` 配置 `important: '#app'`，并在 `frontend/src/styles/index.css` 使用 `@layer` 声明 Tailwind base/components/utilities 的层叠顺序，以确保 `#app` 内 Tailwind utility 类对 Vant 组件根节点可预期生效。

#### Scenario: 组件根节点间距类生效

- **WHEN** 开发者在 `#app` 内为 `van-button` 或 `van-field` 设置 Tailwind 间距类（如 `mt-4`）
- **THEN** 该间距在浏览器中可见生效
- **AND** 无需依赖 `!` 前缀即可覆盖 Vant 默认 margin

#### Scenario: 构建通过

- **WHEN** 执行 `npm run build`（frontend）
- **THEN** 构建成功且无 TypeScript 与 PostCSS 错误

### Requirement: Preflight 与 Vant 组件兼容

前端 SHALL 保留 Tailwind Preflight，并在全局样式中提供与 Vant 表单/按钮组件兼容的最小 base 规则，MUST NOT 因 Preflight 导致 primary 按钮或输入框不可读。

#### Scenario: 主色按钮外观正常

- **WHEN** 用户在 LoginView 或 ProfileView 查看 `van-button type="primary"`
- **THEN** 按钮呈现 Vant primary 样式（背景 `#36B37E`、可点击）
- **AND** 文字与背景对比度足够

#### Scenario: 表单字段可读

- **WHEN** 用户在含 `van-field` 的页面输入文本
- **THEN** 输入框字体大小与颜色正常
- **AND** placeholder 在浅色/深色模式下均可辨认

### Requirement: 样式编写约定文档

前端 SHALL 提供 `frontend/STYLES.md`（或等效文档），说明 Vant 与 Tailwind 共存规则：wrapper 优先、主题用 CSS 变量、`#app` 内避免 `!` 前缀、teleport 浮层例外。

#### Scenario: 文档可被实现者查阅

- **WHEN** 实现者打开 `frontend/STYLES.md`
- **THEN** 文档包含上述至少四条约定
- **AND** 与 `openspec/config.yaml` 中「样式优先 Tailwind、交互优先 Vant」描述一致

## MODIFIED Requirements

### Requirement: Tailwind 布局层保留

页面级布局与自定义卡片样式 SHALL 继续使用 Tailwind CSS（如 `.page-container`、`.card`、间距与渐变），Vant 负责交互控件而非取代全部样式系统。Tailwind utility 在 `#app` 内 SHALL 可覆盖 Vant 组件根节点上的布局/间距类；组件外观定制 SHOULD 优先使用 `frontend/src/styles/vant-theme.css` 中的 CSS 变量而非 Tailwind 硬改 Vant 内部结构。

#### Scenario: 首页预算卡片

- **WHEN** 用户打开首页 Dashboard
- **THEN** 预算渐变卡片等自定义布局仍由 Tailwind 类实现
- **AND** 列表/加载等交互控件可使用 Vant 组件

#### Scenario: 减少感叹号 workaround

- **WHEN** 实现者完成本变更样式层叠任务
- **THEN** 现有视图中仅用于间距/内边距的 `!` Tailwind 类（如 `!mt-4`、`!p-0`）已被移除或改为外层 wrapper 结构
- **AND** 保留的 `!` 类（若有）在代码或 STYLES.md 中有明确例外说明
