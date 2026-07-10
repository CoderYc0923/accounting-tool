## 1. 后端 — 预算服务与批量 Tool

- [x] 1.1 `budgetService.setTotalBudget` 增加 upsert 当月 `budgets`（category_id=null）
- [x] 1.2 新增 `setMonthlyBudgets(userId, { totalAmount, categoryBudgets, month? })` 封装批量写入
- [x] 1.3 新增 `setMonthlyBudgets.ts` Tool 并注册至 `createWriteTools`
- [x] 1.4 更新 `prompts/chat.ts`：一次性多类目预算优先 `set_monthly_budgets`；成功回复说明总预算 vs 当月类目

## 2. 前端 — 超时与反馈

- [x] 2.1 `aiApi.chat` / `quickChat` 设置 `timeout: 45000`
- [x] 2.2 `AiAssistantView.vue` 超时 catch Toast（提示去预算页确认）
- [x] 2.3 `useActionResultsFeedback` 在 budget_set / budget_applied 时失效 dashboard（若适用）

## 3. 文档

- [x] 3.1 更新 `database/SCHEMA.md` 预算字段语义（users vs budgets、按月/跨月）

## 4. 验证

- [x] 4.1 发送用户示例 curl → 45s 内返回 200 + actionResults
- [x] 4.2 确认 `users.monthly_budget=1500` 且 `budgets` 含当月类目行
- [x] 4.3 回复文案含总预算持续有效、类目预算仅当月说明
- [x] 4.4 预算页 `GET /api/budgets` 显示正确 total 与 categoryBudgets

## 5. 前端 — 类目管理删改

- [x] 5.1 `CategoriesView.vue`：自定义二级类目 `van-swipe-cell` 编辑/删除
- [x] 5.2 自定义一级分组卡片标题旁编辑/删除按钮
- [x] 5.3 编辑弹窗复用新增表单，调用 `categoryApi.update`
- [x] 5.4 新增类目表单增加「所属分组」选择（parentId）
- [x] 5.5 系统类目不展示删改；删除前 `vantConfirm` 确认

## 6. 类目验证

- [x] 6.1 编辑自定义类目名称 → 列表更新
- [x] 6.2 删除自定义类目 → API 成功且 UI 刷新
- [x] 6.3 系统类目无删改按钮
