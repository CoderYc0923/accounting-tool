# ai-budget-suggestions

## Purpose

定义 AI 预算建议生成、一键采纳及前端展示要求。

## Requirements

### Requirement: 智能预算建议生成

系统 SHALL 提供 `POST /api/ai/budget-suggestions`，由 budgetAgent 基于用户历史消费与当前预算返回结构化建议 JSON（含类目名称、建议金额、理由文案）。

#### Scenario: 生成预算建议

- **WHEN** 用户请求预算建议
- **THEN** budgetAgent SHALL 返回含类目建议数组的 JSON
- **AND** 每条建议 SHALL 包含 `categoryId`、`suggestedAmount`、`reason`

### Requirement: 预算建议一键采纳

系统 SHALL 提供 `POST /api/ai/budget-suggestions/apply`，支持用户确认后将建议写入或更新 `budgets` 表对应月份记录。

#### Scenario: 一键采纳类目预算

- **WHEN** 用户提交采纳请求含 `categoryId` 与 `amount`
- **THEN** 系统 SHALL upsert 当前用户当月 `budgets` 记录
- **AND** 返回更新后的预算列表片段

#### Scenario: 采纳非本人预算

- **WHEN** 用户尝试采纳不属于自己的 budget 类目
- **THEN** 系统 SHALL 返回 404

### Requirement: 预算建议前端展示

BudgetView SHALL 展示 AI 建议卡片，每条含理由文案与「采纳」按钮；未生成时 SHALL 提供「获取 AI 建议」入口。

#### Scenario: 用户采纳建议

- **WHEN** 用户点击某条建议的「采纳」按钮
- **THEN** 前端 SHALL 调用 apply API 并刷新预算进度
