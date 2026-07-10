# AI 对话设预算超时修复

| 字段 | 值 |
|------|-----|
| **变更 ID** | `fix-ai-chat-budget-timeout` |
| **归档日期** | 2026-07-09 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `ai-chat-assistant`、`ai-agent-platform`、`database-schema-documentation`、`frontend-mobile-ui` |

## 背景

用户在 AI 助手一次性设置总预算+多类目预算时，前端 15s 超时 canceled，但后端已部分写入。Agent 逐类目调用 Tool 耗时长，且预算数据模型（users vs budgets）未对用户说明。

## 变更内容

- 前端 AI 对话超时延长至 45s，超时 Toast 友好提示
- 新增 `set_monthly_budgets` 批量预算 Tool
- 总预算双写 users + budgets
- AI 回复说明总预算持续有效、类目预算仅当月
- SCHEMA.md 预算语义文档
- CategoriesView 自定义类目删改 UI

## 交付物

- `setMonthlyBudgets.ts`、`budgetService.ts` 统一双写
- `aiApi.chat` 45s timeout
- `CategoriesView.vue` swipe-cell 编辑/删除
- `database/SCHEMA.md` 预算说明

## 影响范围

| 模块 | 说明 |
|------|------|
| frontend/ | timeout、AiAssistantView、CategoriesView |
| backend/ | budget Tool/Service、Prompt |
| database/ | SCHEMA.md 文档 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-09-fix-ai-chat-budget-timeout/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-09-fix-ai-chat-budget-timeout/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-09-fix-ai-chat-budget-timeout/tasks.md) |
