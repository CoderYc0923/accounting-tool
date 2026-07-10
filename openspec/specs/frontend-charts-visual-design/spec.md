# frontend-charts-visual-design

## Purpose

定义移动端 H5 数据报表页（ChartsView）Chart.js 图表的 Mint Ledger 语义色板、深浅色主题适配与可读性要求，确保与 Tailwind 品牌色一致且仅影响前端渲染层。

## Requirements

### Requirement: 图表语义色板

前端 SHALL 为 Chart.js 报表使用统一的 Mint Ledger 语义色板，并与 Tailwind 品牌色对齐：

- 品牌/趋势：`#36B37E`（浅色）/ `#4EC991`（深色）
- 支出：`#E85D4C`（浅色）/ `#FF7A6B`（深色）
- 收入：`#22A06B`（浅色）/ `#3DD68C`（深色）

#### Scenario: 柱图支出收入配色

- **WHEN** 用户查看「收支对比」柱状图
- **THEN** 支出系列使用支出语义色（非 `#1D2129` 近黑色）
- **AND** 收入系列使用收入语义色

#### Scenario: 折线趋势配色

- **WHEN** 用户查看「消费趋势」折线图
- **THEN** 折线边框使用品牌主色
- **AND** 区域填充为自上而下渐隐的薄荷色透明渐变

### Requirement: 深浅色主题适配

`ChartsView` 中的 Chart.js 配置 SHALL 根据当前深浅色模式调整网格线、轴标签、图例文字与 Tooltip 背景/文字色。

#### Scenario: 浅色模式可读

- **WHEN** 用户处于浅色模式并打开数据报表页
- **THEN** 轴标签与图例文字在白色卡片背景上清晰可读
- **AND** 网格线为浅灰 `#EEF1F4` 量级，不抢视觉

#### Scenario: 深色模式可读

- **WHEN** 用户处于深色模式并打开数据报表页
- **THEN** 轴标签与图例文字使用浅灰 `#A8B0BB` 量级
- **AND** 网格线为 `#2A3038` 量级，Tooltip 背景为深灰 `#1F2937`

#### Scenario: 主题切换后图表刷新

- **WHEN** 用户在报表页切换深浅色主题
- **THEN** 已渲染图表在 1 秒内以新主题色重绘
- **AND** 不出现永久残留的旧色轴/网格

### Requirement: 饼图可读性

类目占比饼图 SHALL 对后端返回的类目色做前端调和或 fallback，并增加 slice 边框以提升移动端辨识。

#### Scenario: 饼图 slice 间隙

- **WHEN** 饼图存在多个类目数据
- **THEN** 每个 slice 具有 2px 边框
- **AND** 边框颜色随深浅色主题为白或深灰，形成视觉分隔

#### Scenario: 无效类目色 fallback

- **WHEN** 某类目 `color` 缺失或无法解析
- **THEN** 前端使用预定义辅助色序位中的颜色
- **AND** 相邻 slice 颜色可区分

### Requirement: 图表配置集中管理

前端 SHALL 将 Chart.js 通用 options 与色板抽取至独立模块（如 `frontend/src/config/chartTheme.ts`），`ChartsView.vue` MUST NOT 硬编码超过 3 处 hex 色值。

#### Scenario: 主题模块被引用

- **WHEN** 开发者打开 `ChartsView.vue`
- **THEN** 柱/线/饼图 options 通过 `getBaseChartOptions` 或等价工厂函数获取
- **AND** 色板常量定义在 `chartTheme.ts` 单点维护

### Requirement: API 与数据契约不变

本能力 SHALL 仅影响前端图表渲染样式，MUST NOT 修改 `/api/reports/charts` 请求参数或响应结构。

#### Scenario: 图表数据加载不变

- **WHEN** 用户切换「本周/本月/本年」Tab
- **THEN** 仍请求 `reportApi.charts(period)` 且响应字段与迁移前一致

### Requirement: 后端无变更

本能力 MUST NOT 修改 backend 或 database。

#### Scenario: 后端路由不受影响

- **WHEN** 本变更部署
- **THEN** `backend/src/routes/reports.ts` 中 charts 路由逻辑保持不变
