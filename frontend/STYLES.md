# 前端样式约定（Vant 4 + Tailwind CSS）

本项目同时使用 Vant 4（移动交互组件）与 Tailwind CSS（布局与品牌样式）。**Tailwind 3.x 不支持** `@tailwind base layer(...)` 这类 v4 写法，全局样式入口须保持标准三行：

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

## 1. Wrapper 优先（推荐）

布局、间距、flex/grid 等 Tailwind 类**优先写在外层包裹元素**上，而非直接挂在 `van-button`、`van-field`、`van-cell` 等组件根节点：

```vue
<!-- 推荐 -->
<div class="mt-4">
  <van-button type="primary" block>保存</van-button>
</div>
```

## 2. 组件根节点需要覆盖时

Vant 按需注入的组件 CSS 特异性较高，若必须在 `van-*` 根上写 Tailwind 间距/内边距，可使用 `!` 前缀（如 `class="!mt-4"`），或改用 wrapper。

## 3. 组件外观用 CSS 变量

颜色、圆角、TabBar 高度等 Vant 主题定制放在 `src/styles/vant-theme.css`，与 `tailwind.config.js` 品牌色保持一致。不要用 Tailwind 类去改 Vant 组件内部结构（如 `.van-cell__title`）。

## 4. Teleport 浮层

`van-dialog`、`van-toast`、`van-popup` 等挂到 `body` 的节点应使用 Vant props / 插槽，或 `vant-theme.css` 中的 CSS 变量（如 `--van-dialog-background`）。必要时在组件内使用 scoped `:deep(.van-xxx)`。

## 5. `.page-container` 高度

Tab 根页与多数二级页使用 `.page-container`。其 `min-height` 为 **视口高度 − TabBar − 底部安全区**（`100dvh` / `100vh` 回退），**不得**使用 `min-h-screen`（100vh 全屏），避免内容未溢出时出现整页滚动。`padding-bottom` 保留，用于长内容滚动时避开底部 TabBar。

全屏分区布局（如 AI 助手、账单列表）可使用 `.h-screen-tabbar`（定义于 `index.css`），与 `.page-container` 高度计算一致。

## 6. `van-swipe-cell` 右滑删除

左滑删除列表（账单、类目、AI 会话）SHALL 设置明确的 `right-width`（与删除按钮宽度一致），删除按钮使用 `.swipe-delete-btn` 确保 danger 背景可见。

- `.van-swipe-cell` 可设 `overflow: hidden` 隐藏未滑动时的边线
- **禁止**对 `.van-swipe-cell__wrapper` 设 `overflow: hidden`（会裁切右滑操作区导致按钮不可见）
- `van-cell-group inset` 列表可加 `overflow-hidden` 配合圆角裁剪

## 相关文件

| 文件 | 作用 |
|------|------|
| `tailwind.config.js` | Tailwind 配置 |
| `src/styles/index.css` | `@tailwind` 入口、`.card` / `.page-container` |
| `src/styles/vant-theme.css` | Vant CSS 变量与深色模式 |
