## Context

当前 Chat Agent（`chatAgent.ts`）仅注册查询类 Tools：`query_transactions`、`get_budget_status`、`get_category_breakdown`、`list_categories` 及可选 RAG Tools。记账解析能力存在于独立的 `parseAgent` + `POST /api/transactions/parse` + `POST /api/transactions` 链路，与对话入口未打通。

用户通过 `POST /api/ai/chat/quick` 或 `POST /api/ai/chat` 描述消费时，LLM 在无 Tool 可写库的情况下仍可能生成「已记录」类回复，造成 **幻觉落账**。

现有手动记账流程（`AddTransactionView.vue`）：parse → 用户确认 → POST transactions。本产品定位为「AI 全自动智能记账」，对话场景下 **默认自动落账、无需二次确认**（与极速记账页一致）。

## Goals / Non-Goals

**Goals:**

- 用户在任意 AI 对话入口描述明确消费/收入时，系统 **真实写入** `transactions` 表
- 仅当 Tool 成功后才允许 assistant 回复「已记录」
- API 响应携带 `transactionCreated` 供前端 Toast / 缓存刷新
- 复用 `parseAgent` 解析逻辑与学习规则，落账后触发 RAG 索引

**Non-Goals:**

- 不改造 `POST /api/transactions/parse` 独立 API 契约
- 不在本期实现语音/图片 OCR 记账
- 不实现「先预览再确认」的二次确认 UI（若金额/类目歧义，由 Agent 追问而非落账）
- 不支持通过对话修改/删除已有账单（仍走账单页 CRUD）

## Decisions

### 1. 以 LangChain Tool 落账，而非 Orchestrator 前置路由

**选择**：新增 `create_transaction` DynamicStructuredTool，由 Agent 在识别记账意图时调用。

**理由**：与现有 Tool Calling 架构一致；同一轮对话可混合「记账 + 查账」；Prompt 可约束「必须先调 Tool 再声称已记」。

**备选**：Orchestrator 先用正则/分类器检测记账意图 → 直接 parse + insert → 再 chat。缺点：双次 LLM 或硬编码规则，难以处理「记完这笔再告诉我本月餐饮多少」的复合句。

### 2. Tool 内部：parseAgent + 共享 insert 逻辑

**选择**：`createTransaction.ts` 接收 `text: string`（用户原始描述或 Agent 提炼的记账句），内部：

1. 调用 `runParseAgent(userId, text)`
2. 校验 `amount > 0` 且 `categoryId` 非空
3. 调用共享函数 `insertTransaction(userId, parsed)`（从 `routes/transactions.ts` 提取至 `services/transactionService.ts` 或 `ai/langchain/tools/createTransaction.ts` 内联，与路由 POST 逻辑一致）
4. 异步 `indexTransactionById(id)`
5. 返回 JSON 字符串 `{ success, transactionId, amount, categoryName, transactionDate, note }`

**理由**：避免重复解析规则；与极速记账页行为一致。

### 3. Prompt 约束防幻觉

在 `prompts/chat.ts` 增加规则：

- 用户 **陈述** 消费/收入（非提问）时 MUST 调用 `create_transaction`
- **禁止** 在 Tool 未返回 `success: true` 时声称「已记录」「已帮您记上」
- Tool 返回失败（缺金额、无类目）时，友好追问补充信息

### 4. API 响应扩展

`ChatResponse` / SSE `done` 事件增加可选字段：

```ts
transactionCreated?: {
  id: string;
  amount: number;
  categoryName: string;
  transactionDate: string;
  type: 'expense' | 'income';
}
```

**实现**：`chatAgent` 在 `AgentExecutor` 完成后检查 `intermediateSteps`（需开启 `returnIntermediateSteps: true` 或在 Tool 内写入 request-scoped 变量），提取最后一次成功的 `create_transaction` 结果；orchestrator 透传至响应。

流式 SSE 在 `done` 事件中附带 `transactionCreated`。

### 5. 前端反馈

- `AiQuickAsk.vue`：若 `transactionCreated` 存在，`showToast`「已记账 ¥7 · 餐饮」
- `AiAssistantView.vue`：同上；可选在 assistant 气泡下方展示小标签「已自动记账」
- 调用 `useDashboardCache().invalidate()`（若 composable 存在）刷新首页统计

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| LLM 未调用 Tool 仍声称已记 | Prompt 强约束 + 集成测试用例 |
| 类目解析错误自动落账 | 与极速记账相同风险；可后续加「低置信度追问」 |
| 重复落账（用户重复发送同一句） | 本期接受；后续可加同日同金额去重 |
| `returnIntermediateSteps` 略增内存 | 仅 per-request，可接受 |
| Tool 失败但用户以为成功 | 前端仅在有 `transactionCreated` 时 Toast「已记账」 |

## Migration Plan

1. 部署后端（新 Tool + 响应字段，向后兼容）
2. 部署前端（读取可选字段）
3. 无需 DB 迁移
4. 回滚：移除 Tool 注册即可恢复只读对话行为

## Open Questions

- （已决）是否需要用户确认再落账 → **否**，全自动
- （已决）family scope 账单 → 本期默认 `personal`，与快捷对话场景一致
