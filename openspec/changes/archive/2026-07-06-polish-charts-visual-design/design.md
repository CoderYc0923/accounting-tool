## Context

**产品**：AI 智能记账 — 移动端 H5，用户在此页快速理解「钱花在哪儿、收支是否平衡、趋势如何」。

**当前状态**（`frontend/src/views/ChartsView.vue`）：

| 图表 | 现状问题 |
|------|----------|
| 饼图 | 直接用 DB `category.color`，饱和度和色相跳跃大 |
| 柱图 | 支出 `#1D2129` 近黑，移动端沉重；深色模式下与背景融在一起 |
| 折线 | 单色填充 `#36B37E20`，缺乏层次；无点标记 |
| 全局 | `chartOptions` 单一对象，轴/网格/Tooltip 不随主题变化 |

**约束**：Vue 3 + Chart.js 5 + vue-chartjs + Tailwind + Vant；品牌主色 `#36B37E` 不可改。

---

## Design Direction: Mint Ledger（薄荷账本）

> 依据 frontend-design：从「记账本 + 薄荷绿品牌」出发，而非通用 fintech 蓝或 AI 默认暖奶油色。

**页面唯一职责**：三秒内让用户看懂消费结构与趋势。

**Signature 元素**：折线图下方的 **薄荷渐变面积填充** — 全页视觉锚点，其余图表保持克制。

### 色板 Token（6 色）

| Token | 浅色模式 | 深色模式 | 用途 |
|-------|----------|----------|------|
| `chart-primary` | `#36B37E` | `#4EC991` | 品牌、折线、趋势 |
| `chart-expense` | `#E85D4C` | `#FF7A6B` | 支出柱/支出语义 |
| `chart-income` | `#22A06B` | `#3DD68C` | 收入柱（比 primary 略深，区分趋势 vs 收入） |
| `chart-grid` | `#EEF1F4` | `#2A3038` | 网格线 |
| `chart-text` | `#86909C` | `#A8B0BB` | 轴标签、图例 |
| `chart-surface` | `#FFFFFF` | `#1F2937` | Tooltip 背景 |

**饼图辅助色**（当类目色需 fallback 或调和时，按序循环）：

`#36B37E`, `#5B8DEF`, `#E85D4C`, `#FF8C38`, `#9B6BFF`, `#22A06B`, `#F5A623`, `#6B7280`

### 字体与数据呈现

- 轴标签：11px，PingFang SC / system-ui（与 App 一致）
- 图例：底部，圆角矩形 icon（`usePointStyle: false`, `boxWidth: 10`, `padding: 16`）
- Tooltip：圆角 8px，padding 10px，金额前缀 `¥`，千分位可选

### 布局（移动端 375px）

```
┌─────────────────────────┐
│  van-tabs 本周|本月|本年  │
├─────────────────────────┤
│ card: 类目占比            │
│   [饼图 + 右侧紧凑图例]    │  ← 饼图 borderWidth 2, offset 2
├─────────────────────────┤
│ card: 收支对比            │
│   [分组柱图 圆角 bar]      │  ← borderRadius 4
├─────────────────────────┤
│ card: 消费趋势 ★          │
│   [折线 + 渐变 fill]       │  ← signature
├─────────────────────────┤
│ card: TOP10              │
│   排名色点 + cell 列表     │
└─────────────────────────┘
```

---

## Goals / Non-Goals

**Goals:**

- 图表色与 Tailwind `primary` / `income` / `danger` 语义一致且移动端可读
- 深浅色模式下图表元素自动适配
- 配置集中、可复用（未来 HomeView 小图表可引用）

**Non-Goals:**

- 不引入 ECharts / uPlot 等替代库
- 不改后端类目 color 字段
- 不做复杂动画（Chart.js 默认 hover 即可）

---

## Decisions

### 1. 集中主题模块 `chartTheme.ts`

```typescript
// 导出
export const CHART_COLORS = { ... };
export function isDarkMode(): boolean;
export function harmonizePieColors(raw: string[]): string[];
export function getBaseChartOptions(type: 'pie' | 'bar' | 'line'): ChartOptions;
export function createLineGradient(ctx, chartArea): CanvasGradient | string;
```

**理由**：避免 ChartsView 内 200 行 inline options；主题切换时单点更新。

**备选**：CSS 变量 + Chart.js 读取 — Chart.js 不原生读 CSS var，放弃。

### 2. 柱图：支出/收入语义色

- 支出：`chart-expense`（珊瑚红），**不再使用** `#1D2129`
- 收入：`chart-income`
- `borderRadius: 4`（仅 top corners for vertical bar）
- 深色模式：`backgroundColor` 使用上表深色值

**理由**：黑柱在小屏像「缺数据」；珊瑚红与 App `danger` 同系但更柔和。

### 3. 折线：渐变面积 + 点标记

- `borderColor: chart-primary`，`borderWidth: 2`
- `pointRadius: 3`，hover 6
- `fill: true`，`backgroundColor` 为 canvas 线性渐变（top `#36B37E40` → bottom `#36B37E00`）
- 深色模式：渐变起点改为 `#4EC99150`

### 4. 饼图：轻量调和

对后端 `color` 做前端处理（不请求后端）：

1. 若颜色无效或过于接近白/黑 → 用辅助色序位 fallback
2. 否则保留 hue，将 saturation 限制在 55–75%，lightness 在 45–60%（HSL 变换）
3. `borderWidth: 2`，`borderColor` 随主题白/深灰，形成 slice 间隙

### 5. 主题感知

- 读取 `document.documentElement.classList.contains('dark')` 或 `useThemeStore().isDark`
- `ChartsView` 在 `toggleTheme` 后需 `chartKey++` 强制 Chart 重绘（watch theme）
- scales.x/y.grid.color、ticks.color、plugins.legend.labels.color 全部来自 token

### 6. TOP10 列表视觉

- 排名 1–3：小圆点背景分别为 `chart-expense` / `chart-primary` / `chart-income` 的 15% 透明度
- 金额使用 `font-tabular-nums`（Tailwind `tabular-nums`）

---

## Risks / Trade-offs

- **[Risk] 饼图调和后与原类目色略有偏差** → 保留 hue，用户仍可凭名称+图标识别
- **[Risk] 主题切换时 Chart.js 不自动刷新** → watch `isDark` 递增 `chartRenderKey`
- **[Trade-off] 渐变 fill 需 canvas context** → 在 `createLineGradient` 回调中处理，略增代码量

---

## Migration Plan

1. 新建 `chartTheme.ts` 与单元色板
2. 重构 ChartsView 三个 chart computed + options
3. 添加 theme watch 与 TOP10 样式
4. 375px + dark mode 人工验收

## Open Questions

- 饼图图例是否改为右侧 `legend.position: 'right'`（窄屏可能挤压）→ 默认保持 bottom，数据项 >6 时考虑 right
- 是否在 `tailwind.config.js` 同步导出 chart token — 可选，优先 TS 常量
