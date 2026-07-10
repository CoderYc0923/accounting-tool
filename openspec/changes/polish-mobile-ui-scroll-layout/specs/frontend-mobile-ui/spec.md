## ADDED Requirements

### Requirement: 首页顶部信息固定

`HomeView.vue` SHALL 将问候语（「你好，{nickname}」）与「本月预算剩余」渐变卡片固定在页面顶部；用户向下滚动浏览类目、快捷入口等内容时，上述两块 MUST NOT 滚出视口。

#### Scenario: 首页向下滚动

- **WHEN** 用户在首页向下滚动浏览「类目消费」或底部快捷入口
- **THEN** 问候语与预算剩余卡片 SHALL 保持固定在可视区域顶部
- **AND** 下方 RiskBadge、今日收支等卡片 SHALL 在其下方正常滚动

### Requirement: 账单页分区滚动

`TransactionsView.vue` SHALL 采用固定 + 滚动分区布局：顶栏 `AppHeader`、搜索框、类型 Tab 及底部分页器固定；仅账单列表（`van-cell-group` 内 `van-swipe-cell` 条目）区域可垂直滚动。

#### Scenario: 账单列表滚动

- **WHEN** 用户在账单明细页上下滑动
- **THEN** 搜索栏与类型 Tab SHALL 保持固定不动
- **AND** 仅列表条目区域发生滚动

#### Scenario: 分页器可见

- **WHEN** 账单总数超过一页且用户滚动至列表底部
- **THEN** 分页器 SHALL 仍可见且可操作（不被列表滚动遮挡）

### Requirement: page-container 高度适配 TabBar

全局样式 `.page-container`（`frontend/src/styles/index.css`）SHALL 使用「视口高度 − TabBar 高度 − 底部安全区」作为最小/可用高度，MUST NOT 使用 `min-h-screen`（100vh 全屏）导致 Tab 页在内容未溢出时仍可滚动。

Tab 根页（含 TabBar 的 MainLayout 子路由）SHALL 通过 `.page-container` 或等价 utility 获得正确可用高度；已有 `padding-bottom` 为 TabBar 留白的行为 MUST 保留。

#### Scenario: 个人中心无多余滚动

- **WHEN** 用户在 `/profile` 且页面内容高度未超出可用视口
- **THEN** 页面 SHALL NOT 出现整页纵向滚动条
- **AND** 底部 TabBar SHALL 正常显示且不被内容遮挡

#### Scenario: 二级页高度一致

- **WHEN** 用户打开 `/budget` 等带 AppHeader 的二级页
- **THEN** `.page-container` 高度计算 SHALL 与 Tab 根页使用同一套全局规则（减去 TabBar 与安全区）

### Requirement: van-swipe-cell 未滑动时隐藏删除区

所有使用 `van-swipe-cell` 左滑删除的页面（含 `TransactionsView`、`CategoriesView`、`AiAssistantView` 会话列表）SHALL 在用户未滑动时完全隐藏右侧删除按钮，MUST NOT 露出红色边线或删除区背景。

#### Scenario: 账单列表默认态

- **WHEN** 用户查看账单列表且未对任一行执行左滑
- **THEN** 每行右侧 SHALL NOT 可见红色删除条或边线

#### Scenario: 左滑后显示删除

- **WHEN** 用户对某行左滑
- **THEN** 右侧 SHALL 完整展示删除按钮且可点击

## MODIFIED Requirements

### Requirement: Tailwind 布局层保留

页面级布局与自定义卡片样式 SHALL 继续使用 Tailwind CSS（如 `.page-container`、`.card`、间距与渐变），Vant 负责交互控件而非取代全部样式系统。与 Vant 组件样式冲突时 SHALL 优先使用外层 wrapper 或 `!` 前缀 utility；组件外观定制 SHOULD 使用 `vant-theme.css` CSS 变量。

`.page-container` SHALL 使用 `min-height: calc(100dvh - var(--van-tabbar-height) - env(safe-area-inset-bottom))`（含 `100vh` 回退），并保留现有水平 padding 与底部 TabBar 留白 padding。

#### Scenario: 首页预算卡片

- **WHEN** 用户打开首页 Dashboard
- **THEN** 预算渐变卡片等自定义布局仍由 Tailwind 类实现
- **AND** 列表/加载等交互控件可使用 Vant 组件

#### Scenario: page-container 不撑满整屏

- **WHEN** 开发者在 Tab 页使用 `.page-container`
- **THEN** 容器高度 SHALL 扣除 TabBar 与安全区，而非占满 100vh
