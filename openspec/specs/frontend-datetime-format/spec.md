# frontend-datetime-format

## Purpose

定义移动端 H5 前端面向用户展示的日期时间格式规范与统一工具函数，避免各 View 内联 `toLocaleString()` 导致格式不一致。

## Requirements

### Requirement: 统一日期时间展示格式

前端所有面向用户展示的日期时间（含 AI 会话列表、账单日期时间、备份/报告等）SHALL 使用 `年/月/日 时:分:秒` 格式，即 `YYYY/MM/DD HH:mm:ss`（24 小时制，月日时分秒不足两位补零）。

系统 SHALL 提供 `frontend/src/utils/formatDateTime.ts`（或等价路径）作为唯一格式化入口，View 与组件 MUST NOT 各自调用 `toLocaleString()` 产生不一致格式。

#### Scenario: AI 会话列表时间

- **WHEN** 用户在 AI 助手侧栏查看会话 `updated_at`
- **THEN** 展示格式 SHALL 为 `2026/07/10 14:30:05` 样式

#### Scenario: 账单列表日期

- **WHEN** 用户在账单明细查看交易日期时间字段
- **THEN** 若展示含时间部分，SHALL 使用同一 `formatDateTime` 工具；仅日期场景 MAY 使用 `YYYY/MM/DD` 子函数

#### Scenario: 工具函数可复用

- **WHEN** 开发者在新 View 中展示 `created_at` 或 `updated_at`
- **THEN** SHALL 从 `formatDateTime` 导入，而非内联 `new Date().toLocaleString()`
