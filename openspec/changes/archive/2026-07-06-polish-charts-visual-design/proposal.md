## Why

`ChartsView.vue` 接入 Vant 后，Chart.js 图表仍使用硬编码色值（支出柱 `#1D2129`、收入 `#00B42A`、折线 `#36B37E`），未与 App 品牌色体系及深浅色模式对齐。移动端小屏下图例、网格线、Tooltip 对比度不足，饼图直接沿用后端类目色缺乏统一调和，整体观感割裂。需要在不更换 Chart.js 的前提下，建立统一的图表视觉规范并落地到报表页。

## What Changes

- 基于 **Mint Ledger（薄荷账本）** 视觉方向，定义前端图表色板与 Chart.js 主题 token（浅/深双模式）
- 抽取 `frontend/src/config/chartTheme.ts`（或等价模块），集中管理 Pie/Bar/Line 的 colors、grid、legend、tooltip 配置
- 重构 `ChartsView.vue`：收支柱图改用语义色（支出珊瑚红、收入翡翠绿），折线图使用品牌薄荷渐变填充
- 饼图对后端类目色做轻量调和（保留识别度、统一饱和度），并增加 slice 间距提升移动端可读性
- 图表轴标签、图例、Tooltip 随 `dark` class 自动切换文字/网格色
- TOP10 列表排名序号使用图表 accent 色点缀，与上方图表视觉连贯
- **Non-Goals**：不修改 `/api/reports/charts` 数据结构；不替换 Chart.js / vue-chartjs

## Capabilities

### New Capabilities

- `frontend-charts-visual-design`：定义移动端 H5 报表页 Chart.js 配色、主题切换与可读性验收标准

### Modified Capabilities

- （无）

## Impact

- **frontend/**：
  - `src/views/ChartsView.vue` — 图表配置与样式重构
  - `src/config/chartTheme.ts`（新建）— 图表 token 与 `getChartOptions()` 工厂
  - 可选：`src/styles/vant-theme.css` 或 `chartTheme.ts` 内 CSS 变量与 Tailwind 色板对齐
- **backend/**、**database/**：无变更
