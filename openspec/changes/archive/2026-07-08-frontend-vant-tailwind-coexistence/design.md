## Context

当前前端样式栈：

| 来源 | 加载方式 | 典型问题 |
|------|----------|----------|
| Tailwind Preflight | `index.css` 中 `@tailwind base` | 重置 `button`/`input` 等标签，与 Vant 组件内原生元素叠加 |
| Tailwind utilities | `@tailwind utilities` | 特异性低于 Vant 组件类（如 `.van-button`），且 Vant 按需 CSS 可能晚于主包注入 |
| Vant 组件样式 | `VantResolver({ importStyle: true })` 按路由 chunk 注入 | 覆盖写在组件根上的 utility 类 |
| 品牌主题 | `vant-theme.css` CSS 变量 | 已正确配置，与 Tailwind 色板一致 |

项目中已出现多处 workaround：`class="!mt-4"`、`class="!p-0"`（LoginView、ProfileView、HomeView 等），说明层叠问题已影响日常开发。

约束（来自 `openspec/config.yaml`）：不得替换 Vant 或 Tailwind；布局/间距用 Tailwind，交互控件用 Vant。

## Goals / Non-Goals

**Goals:**

- Tailwind utility 在 `#app` 内对 Vant 组件根节点可预期生效（间距、宽高、display 等常用类）
- Preflight 不破坏 `van-button`、`van-field` 等默认可读外观
- 文档化「wrapper 优先」编写约定，减少未来冲突
- 移除已确认冗余的 `!` 前缀，保持代码整洁

**Non-Goals:**

- 全站改用 `van-nav-bar` 或放弃 Tailwind
- 将 Vant 改为全量 CSS 引入或关闭 `importStyle`
- 重写所有页面布局结构
- 引入 CSS-in-JS 或 UnoCSS 等替代方案

## Decisions

### 1. Tailwind `important: '#app'` 提升 utilities 优先级

**选择**：在 `frontend/tailwind.config.js` 增加：

```js
export default {
  important: '#app',
  // ...
};
```

**理由**：Vant 按需样式随组件 chunk 注入，加载顺序不可控；将 utilities 限定在 `#app` 下并提升优先级，可在不污染全局（如 Toast/Dialog teleport 到 body 时需谨慎）的前提下，让 `mt-4`、`flex` 等类稳定覆盖 Vant 组件默认 margin/padding。

**替代方案**：

- `important: true` — 污染全局，可能影响 Vant teleport 节点 → 拒绝
- 全部用 `!` 前缀 — 已证明难维护 → 拒绝
- 关闭 Preflight — 损失 Tailwind 一致性 → 仅作补充而非主方案

**Teleport 注意**：`van-dialog`、`van-toast` 等挂载在 `body` 下时不在 `#app` 内；这些场景继续用 Vant 自带 API/变量，不依赖 Tailwind utility 覆盖。

### 2. CSS `@layer` 声明层叠顺序

**选择**：在 `frontend/src/styles/index.css` 顶部声明：

```css
@layer vant, tailwind-base, tailwind-components, tailwind-utilities;
```

并将现有 `@tailwind base/components/utilities` 分别放入对应 layer（Tailwind 3.4+ 支持 `layer()` 语法）。Vant 按需 CSS 无法直接 `@import layer(vant)`，但 layer 顺序声明仍有助于 base/components 与 utilities 的内部顺序；配合 `#app important` 解决主要冲突。

**文件**：`frontend/src/styles/index.css`

### 3. Preflight 与 Vant 标签兼容

**选择**：保留 Preflight，在 `@layer base` 末尾增加最小化修复：

```css
@layer base {
  /* 避免 Preflight 清除 van-button 可点击区域与字体继承 */
  .van-button,
  .van-field__control {
    font: inherit;
  }
}
```

若验收仍发现 primary 按钮背景被 reset 覆盖，再针对 `.van-button--primary` 补充一行（优先依赖 Vant 自身样式 + decision 1，避免过度覆盖）。

**不选择** `corePlugins: { preflight: false }` — 会破坏 `.card`、`.page-container` 等 Tailwind 布局一致性。

### 4. 编写约定（文档 + code review 准则）

**选择**：新增 `frontend/STYLES.md`（简短），约定：

1. **Wrapper 优先**：布局/间距类写在包裹 `van-*` 的外层 `div` 上，而非组件根（例：`<div class="mt-4"><van-button /></div>`）
2. **组件外观**：颜色/圆角/主题用 `vant-theme.css` CSS 变量或 Vant props，不用 Tailwind 改 Vant 内部结构
3. **`!` 前缀**：仅用于 teleport 到 body 的浮层或第三方图表区域；`#app` 内默认禁止
4. **Scoped 样式**：需穿透 Vant 内部时用 `:deep(.van-xxx)`，不混用全局 utility 硬盖

### 5. 清理冗余 `!` 类

**选择**：在 `important: '#app'` 生效后，逐文件移除仅用于间距/内边距的 `!` 前缀（LoginView、ProfileView、HomeView、BudgetView、ReportView、AddTransactionView、AiSettingsView 等）。保留确实需要的例外并加一行注释说明原因（若有）。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| `#app important` 导致部分 utility 意外覆盖 Vant 内部布局 | 约定 wrapper 优先；验收 375px 下主要页面视觉回归 |
| Dialog/Toast 在 body 下无法使用 `#app` utilities | 文档明确：浮层只用 Vant API/变量 |
| 移除 `!` 后个别边缘页面仍不生效 | 改为 wrapper 结构而非恢复 `!` |
| `@layer` 与旧浏览器 | 项目目标现代移动 WebView，可接受 |

## Migration Plan

1. 改 `tailwind.config.js` + `index.css`（无运行时迁移）
2. `npm run build` 验证
3. 手动 spot-check：Login、Home、Profile、AI 助手、Budget
4. 批量移除 `!` 并再次 build
5. 合并后通知团队阅读 `frontend/STYLES.md`

回滚：还原 `tailwind.config.js` 的 `important` 与 `index.css` layer 改动即可。

## Open Questions

- 无阻塞项；若验收发现 Dialog 内需要 Tailwind 布局，可单独为 `.van-dialog__content` 增加 scoped 样式，不扩大 `important` 范围。
