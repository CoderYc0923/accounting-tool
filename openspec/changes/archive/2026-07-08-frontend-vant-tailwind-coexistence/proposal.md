## Why

项目同时使用 Vant 4（按需注入组件样式）与 Tailwind CSS（Preflight + utilities）。Vant 组件 CSS 常在运行时晚于全局样式加载，且选择器特异性较高，导致在 `van-button`、`van-field`、`van-cell` 等根节点上写的 Tailwind 间距/布局类（如 `mt-4`、`p-0`）经常不生效，开发者被迫大量使用 `!` 前缀。需要在不更换技术栈的前提下，建立可预期的层叠顺序与编写规范，减少样式冲突与维护成本。

## What Changes

- 在 `tailwind.config.js` 与 `frontend/src/styles/index.css` 中建立 **Vant 与 Tailwind 的 CSS 层叠策略**（`important: '#app'` + `@layer` 顺序声明）
- 补充 **Preflight 与 Vant 组件的兼容处理**，避免 Tailwind reset 破坏按钮/表单默认外观
- 新增前端样式共存 **编写约定文档**（何时用 Tailwind wrapper、何时用 Vant CSS 变量、`!` 前缀的例外场景）
- 审计现有页面中因冲突而添加的 `!` 类，在全局策略生效后移除不再必要的 `!` 前缀
- 在 `openspec/config.yaml` 上下文或 README 中引用该约定，供后续 change 遵循

## Capabilities

### New Capabilities

（无 — 本变更扩展既有前端 UI 能力，不引入新业务域）

### Modified Capabilities

- `frontend-mobile-ui`：在「Tailwind 布局层保留」要求之上，新增样式层叠顺序、Preflight 兼容及编写约定的可验收需求

## Impact

- **frontend/**（主要）
  - `frontend/tailwind.config.js` — 层叠优先级配置
  - `frontend/src/styles/index.css` — `@layer` 顺序与 Preflight 兼容
  - `frontend/src/styles/vant-theme.css` — 必要时补充变量说明
  - `frontend/src/views/*.vue`、`frontend/src/components/*.vue` — 移除冗余 `!` 类、调整 wrapper 结构（按需）
  - 可选：`frontend/STYLES.md` 或 `frontend/README.md` 样式章节
- **openspec/** — delta spec 更新 `frontend-mobile-ui`
- **backend/**、**database/** — 无影响
