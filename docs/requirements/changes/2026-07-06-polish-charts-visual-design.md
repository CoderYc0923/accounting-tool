# 图表视觉设计优化

| 字段 | 值 |
|------|-----|
| **变更 ID** | `polish-charts-visual-design` |
| **归档日期** | 2026-07-06 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `frontend-charts-visual-design` |

## 背景

ChartsView 图表使用硬编码色值，未与品牌色及深浅色模式对齐，移动端图例/网格/Tooltip 对比度不足，观感割裂。

## 变更内容

- 定义 Mint Ledger 图表色板与 Chart.js 主题 token（浅/深双模式）
- 抽取 `chartTheme.ts` 集中管理配置
- 饼/柱/折线图语义色与深浅色自适应
- TOP10 列表与图表视觉连贯

## 交付物

- `frontend/src/config/chartTheme.ts`
- ChartsView 图表重构
- `frontend-charts-visual-design` OpenSpec 规格

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | 无变更 |
| frontend/ | ChartsView、chartTheme、样式 |
| database/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-06-polish-charts-visual-design/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-06-polish-charts-visual-design/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-06-polish-charts-visual-design/tasks.md) |
