## Why

用户在 AI 助手页发送「帮我设置月度预算，总共1500，停车费300，水电煤300」时，`POST /api/ai/chat` 在前端 **15s** 超时 canceled，但后端已通过 `set_total_budget` 等 Tool **部分写入** `users.monthly_budget`。用户看到失败却数据已变，体验混乱。

根因：

1. **前端 axios 全局 timeout 15s**，多 Tool 调用 + LLM 推理（总预算 + 多个类目预算）易超 15s
2. **Agent 逐类目调用** `set_category_budget`，迭代次数多、耗时长
3. **预算数据模型不直观**：`users.monthly_budget` 与 `budgets` 表职责未对用户/AI 说明；`setTotalBudget` 仅写 users，与 `applyBudgetSuggestions` 双写逻辑不一致

## What Changes

- 前端 `aiApi.chat` / `quickChat` 超时延长至 **45s**（与 ai-report 一致）；AI 助手页发送中展示 loading，超时 Toast 明确提示
- 新增 **`set_monthly_budgets` 批量 Tool**：一次调用写入总预算 + 多个类目预算，减少 Agent 迭代
- 统一 `setTotalBudget` / 批量 Tool：**同时更新 `users.monthly_budget` 与当月 `budgets`（category_id=null 行）**
- AI 回复 SHALL 说明：总预算为**默认持续有效**；类目预算为**当月（YYYY-MM）**记录，下月需重新设置或沿用总预算
- 更新 `database/SCHEMA.md` 预算字段说明
- **类目管理页**：自定义类目支持编辑（名称/图标/颜色）与删除；系统类目只读（后端 API 已有，前端缺编辑且顶级自定义类目无法删）

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `ai-chat-assistant`：`/api/ai/chat` 前端超时与 AI 助手超时 UX
- `ai-agent-platform`：批量预算 Tool；预算写入与 REST 行为一致
- `database-schema-documentation`：users.monthly_budget vs budgets 表语义说明
- `frontend-mobile-ui`：类目管理页自定义类目删改交互

## Impact

- **frontend/**：`api/index.ts` timeout；`AiAssistantView.vue` 超时提示；`CategoriesView.vue` 删改 UI
- **backend/**：`budgetService.ts`、`setMonthlyBudgets.ts` Tool、`setTotalBudget.ts`、chat Prompt
- **database/**：无 schema 变更；`SCHEMA.md` 文档更新
