## Context

当前 Chat Agent 已有三个只读 SQL Tool：

| Tool | 用途 | 月度总额 |
|------|------|----------|
| `query_transactions` | 明细列表（LIMIT 20） | ❌ 需 LLM 自行求和，易错 |
| `get_budget_status` | 预算 + `totalSpent` | ✅ 有 `totalSpent` 但描述偏预算 |
| `get_category_breakdown` | 类目排名 + `grandTotal` | ✅ 可用但语义偏「分类」 |

用户问「本月花了多少」时，LLM 可能：
1. 不调用任何 Tool，直接编造「0 元」
2. 调用 `query_transactions` 但未传日期范围或只对 20 条求和

`ragAvailable` 已在 `chatAgent.ts` 通过 `isChromaAvailable()` 计算并随 `/api/ai/chat` 返回，但前端未展示，用户不知其含义。

**RAG 与 SQL 分工**（现有设计）：
- RAG：语义回忆（「上次三亚花了多少」）→ 需 `CHROMA_URL` + Chroma heartbeat + Embedding
- SQL：精确聚合（「本月花了多少」）→ 不依赖 RAG

## Goals / Non-Goals

**Goals:**
- 「本月/这个月花了多少」类问题返回与数据库一致的支出总额
- 新增专用聚合 Tool，降低 LLM 选错 Tool 的概率
- Prompt 明确工具路由规则
- 文档化 `ragAvailable` 开启条件

**Non-Goals:**
- 不改动 Chroma / RAG 索引 Pipeline
- 不新增 REST API（仅 LangChain Tool）
- 不实现服务端「未调 Tool 则拦截含金额回复」的硬校验（成本高，先靠 Tool + Prompt）

## Decisions

### 1. 新增 `get_monthly_spending_summary` Tool

**文件**：`backend/src/ai/langchain/tools/getMonthlySpendingSummary.ts`

**参数**：
- `month?: string` — YYYY-MM，默认当月
- `type?: 'expense' | 'income' | 'both'` — 默认 `expense`

**SQL**（与 `getBudgetStatus` / reports 一致）：
```sql
SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
FROM transactions
WHERE user_id = ? AND type = ? AND deleted_at IS NULL
  AND transaction_date >= ? AND transaction_date < ?
```

**返回**：
```json
{ "month": "2026-07", "type": "expense", "total": 1234.56, "transactionCount": 15 }
```

**理由**：单一职责、返回预聚合数字，LLM 无需求和。比仅强化 Prompt 更可靠。

**备选**：仅改 Prompt 强制用 `get_budget_status` — 拒绝，因 Tool 描述偏预算，模型仍可能忽略。

### 2. Prompt 工具路由规则

在 `backend/src/ai/langchain/prompts/chat.ts` 增加：

- 「本月/这个月/某月 **总共** 花了/收入多少」→ `get_monthly_spending_summary`（首选）或 `get_budget_status.totalSpent`
- 「某类目花了多少」→ `get_category_breakdown` 或带 `categoryName` 的 `query_transactions`
- 「列几条账单」→ `query_transactions`
- 禁止在未调用上述 SQL Tool 的情况下回答具体金额

同时更新 `query_transactions` 的 description：「仅用于查询账单明细列表，月度总额请用 get_monthly_spending_summary」。

### 3. `ragAvailable` 文档化（不改逻辑）

现有逻辑（`vectorStore.ts`）：
1. `CHROMA_URL` 未设置 → `false`
2. 调用 `ChromaClient.heartbeat()` 失败 → `false`（缓存结果）
3. 成功 → `true`，挂载 RAG Tools

在 `ai-rag-retrieval` spec 中 ADDED 说明；`ai-chat-assistant` spec 中说明响应字段含义。

### 4. 前端轻量提示（可选）

`AiAssistantView.vue`：首条消息响应后若 `ragAvailable === false`，在消息区顶部展示一次性 `van-notice-bar`（可关闭）：「语义检索未启用，查账与统计仍可用」。

## Risks / Trade-offs

- **[Risk] LLM 仍可能不调用 Tool** → Prompt 强化 + 专用 Tool 名称语义清晰；后续可考虑 middleware 检测 intermediateSteps
- **[Risk] 与 `get_budget_status.totalSpent` 重复** → 保留两者：`get_budget_status` 用于预算对比场景；`get_monthly_spending_summary` 用于纯花费问答
- **[Trade-off] 不增加 Tool 调用校验** → 实现简单，依赖模型遵循 Prompt

## Migration Plan

1. 部署 backend Tool + Prompt 变更
2. 无需数据库迁移
3. 前端提示为可选，可独立发布
4. 回滚：移除新 Tool 注册、还原 Prompt

## Open Questions

（无 — 实现路径明确）
