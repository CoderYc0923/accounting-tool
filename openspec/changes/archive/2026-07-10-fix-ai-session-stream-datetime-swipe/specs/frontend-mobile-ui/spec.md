## MODIFIED Requirements

### Requirement: van-swipe-cell 未滑动时隐藏删除区

所有使用 `van-swipe-cell` 左滑删除的页面（含 `TransactionsView`、`CategoriesView`、`AiAssistantView` 会话列表）SHALL 在用户未滑动时完全隐藏右侧删除按钮，MUST NOT 露出红色边线或删除区背景；用户左滑后 SHALL 完整展示可点击的 danger 删除按钮（非空白或不可见）。

实现 MUST NOT 对 `.van-swipe-cell__wrapper` 设置 `overflow: hidden` 导致右滑操作区被裁切不可见；SHOULD 使用 `right-width` 属性、列表外层 `overflow-hidden` 圆角裁剪，以及 danger 按钮 `--van-button-danger-background` 等确保深浅色模式下可见。

#### Scenario: 账单列表默认态

- **WHEN** 用户查看账单列表且未对任一行执行左滑
- **THEN** 每行右侧 SHALL NOT 可见红色删除条或边线

#### Scenario: 左滑后显示删除

- **WHEN** 用户对账单行左滑
- **THEN** 右侧 SHALL 展示红色「删除」按钮且文字/背景可见可点

#### Scenario: 深色模式下删除按钮可见

- **WHEN** 用户在深色模式左滑删除
- **THEN** danger 按钮 SHALL 保持可辨识的红色背景与白色文字
