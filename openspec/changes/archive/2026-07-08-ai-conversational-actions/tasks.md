## Phase 1 — 对话自动记账

> 吸收 `ai-chat-auto-record-transaction`；完成后 archive 该变更。

### 1.1 后端共享写入

- [x] 1.1.1 提取 `transactionService.create`（与 `routes/transactions.ts` POST 一致：scope=personal、RAG 索引）
- [x] 1.1.2 新增 `createTransaction.ts` Tool：parseAgent → 校验 → insert
- [x] 1.1.3 在 `tools/index.ts` 导出

### 1.2 Chat Agent 与 API

- [x] 1.2.1 `chatAgent.ts` 注册 `create_transaction`；`returnIntermediateSteps` 提取结果
- [x] 1.2.2 更新 `prompts/chat.ts`：陈述消费必须调 Tool；禁止未成功时声称已记
- [x] 1.2.3 定义 `ActionResult` 类型；`orchestrator` 返回 `actionResults` + 兼容 `transactionCreated`
- [x] 1.2.4 SSE `done` 事件携带 `actionResults`

### 1.3 前端 Phase 1

- [x] 1.3.1 `api/index.ts` 增加 `ActionResult`、`actionResults` 类型
- [x] 1.3.2 `AiQuickAsk.vue` / `AiAssistantView.vue`：记账成功 Toast + 缓存失效

### 1.4 Phase 1 验证

- [x] 1.4.1 「今天花了7块钱吃了个中饭」→ 落库 + `actionResults`
- [x] 1.4.2 纯查询「本月花了多少」→ 无写 action
- [x] 1.4.3 「今天吃了中饭」→ 追问金额、无落库

---

## Phase 2 — 预算与备份

### 2.1 后端 Services

- [x] 2.1.1 提取 `budgetService.setTotal` / `setCategory` / `applySuggestions`
- [x] 2.1.2 提取 `backupService.create`

### 2.2 写 Tools

- [x] 2.2.1 `setTotalBudget.ts`、`setCategoryBudget.ts`、`applyBudgetSuggestions.ts`、`createBackup.ts`
- [x] 2.2.2 注册至 `chatAgent`；Prompt 补充预算/备份意图规则

### 2.3 前端 Phase 2

- [x] 2.3.1 解析 `budget_set`、`backup_created` actionResults 并 Toast
- [x] 2.3.2 预算/首页缓存失效

### 2.4 Phase 2 验证

- [x] 2.4.1 「本月总预算 5000」→ budgets 更新
- [x] 2.4.2 「帮我备份数据」→ backups 表新增
- [x] 2.4.3 「把餐饮预算调到 800」→ 类目预算更新

---

## Phase 3 — 类目与家庭（多轮槽位）

### 3.1 后端 Services

- [x] 3.1.1 提取 `categoryService.create` / `update`
- [x] 3.1.2 提取 `familyService.create` / `join`

### 3.2 写 Tools（槽位填充）

- [x] 3.2.1 `createCategory.ts`：缺 name/type 返回 `missing`，不写库
- [x] 3.2.2 `updateCategory.ts`、`createFamily.ts`、`joinFamily.ts`
- [x] 3.2.3 Prompt：缺字段时必须追问，禁止猜测写库

### 3.3 前端 Phase 3

- [x] 3.3.1 `category_created`、`family_created`、`family_joined` 反馈
- [x] 3.3.2 AiQuickAsk 对 `missing` 展示追问（可选引导至助手页）
- [x] 3.3.3 创建家庭成功展示邀请码

### 3.4 Phase 3 验证

- [x] 3.4.1 多轮：「帮我加个类目」→「宠物医疗，支出，红色」→ 类目创建
- [x] 3.4.2 「建个家庭群叫张家」→ 返回邀请码
- [x] 3.4.3 有效邀请码加入家庭

---

## Phase 4 — 破坏性操作（预览确认）

### 4.1 后端 Services & Tools

- [x] 4.1.1 提取 `transactionService.update` / `delete`（软删）
- [x] 4.1.2 提取 `categoryService.delete`、`familyService.removeMember`
- [x] 4.1.3 Tools 支持 `confirmed` 参数；未确认返回 `preview`

### 4.2 Prompt 与 Agent

- [x] 4.2.1 Prompt：删改/踢人必须先预览，等用户「确认」
- [x] 4.2.2 定位歧义时先 `query_transactions` / `list_categories` 再让用户选择

### 4.3 前端 Phase 4

- [x] 4.3.1 解析 `preview` + `awaiting_confirmation` 状态
- [x] 4.3.2 可选 `van-dialog` 确认组件（AiAssistantView）
- [x] 4.3.3 删除/更新成功 Toast + 缓存刷新

### 4.4 Phase 4 验证

- [x] 4.4.1 「删掉今天7元中饭」→ 预览 → 确认 → 软删除
- [x] 4.4.2 未确认时不删除
- [x] 4.4.3 删自定义类目（确认流）

---

## 收尾

- [x] 5.1 Archive `ai-chat-auto-record-transaction`（内容已吸收）
- [x] 5.2 Sync specs 至 `openspec/specs/`
