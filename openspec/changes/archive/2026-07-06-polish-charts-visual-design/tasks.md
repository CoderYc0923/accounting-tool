## 1. 图表主题模块（frontend/src/config/）

- [x] 1.1 新建 `chartTheme.ts`：定义 `CHART_COLORS`（浅/深）、`harmonizePieColor(s)`、`isDarkMode()`
- [x] 1.2 实现 `getBaseChartOptions(type)` 返回 grid/legend/tooltip/scales 的主题感知配置
- [x] 1.3 实现 `createLineGradient(chart)` 供折线图 area fill 使用

## 2. ChartsView 重构（frontend/src/views/ChartsView.vue）

- [x] 2.1 柱图：支出/收入改用语义色，`borderRadius: 4`
- [x] 2.2 折线：品牌色描边 + 渐变 fill + 点标记
- [x] 2.3 饼图：调和类目色 + slice borderWidth/borderColor
- [x] 2.4 引入 `useThemeStore`，watch 主题变化并 `chartRenderKey++` 强制重绘
- [x] 2.5 TOP10 列表：排名 1–3 accent 色点 + `tabular-nums` 金额

## 3. 验收

- [x] 3.1 `npm run build`（frontend）通过
- [x] 3.2 375px 浅色模式：三图表 + TOP10 可读，支出柱非近黑色
- [x] 3.3 深色模式：切换主题后 grid/legend/tooltip 正确更新
- [x] 3.4 确认 `/api/reports/charts` 无前端请求改动
