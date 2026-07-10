## Why

用户在 AI 助手页提问「我这个月花了多少」时，接口返回「花费 0 元」，但本月数据库中确有支出记录。Prompt 虽要求聚合统计必须调用 SQL Tool，但 Agent 可能未调用 Tool 或误用 `query_transactions`（仅返回最多 20 条明细、需 LLM 自行求和），导致编造数字。同时用户不清楚响应字段 `ragAvailable` 的含义与开启条件。

## What Changes

- 新增 **`get_monthly_spending_summary` SQL Tool**：服务端直接返回指定月份支出/收入总额、笔数，与报表 API 使用相同的 `monthDateRange` 语义
- 强化 Chat Prompt：「本月/这个月花了多少」类问题 MUST 优先调用 `get_monthly_spending_summary` 或 `get_budget_status`（读取 `totalSpent`），禁止未调用 SQL Tool 即回答金额
- 优化 `query_transactions` 描述：明确仅用于明细列表，**不得**用于月度总额统计
- `POST /api/ai/chat` 响应文档化 `ragAvailable`：当 `CHROMA_URL` 已配置且 Chroma heartbeat 成功时为 `true`，挂载 RAG Tools；否则为 `false`，仅 SQL Tools（本月总额不依赖 RAG）
- （可选）前端 AI 助手页在 `ragAvailable: false` 时展示轻量提示「语义检索未启用，精确查账仍可用」

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `ai-chat-assistant`：月度花费问答 MUST 基于 SQL Tool 返回真实数据；响应 `ragAvailable` 字段语义说明
- `ai-agent-platform`：新增 `get_monthly_spending_summary` Tool；Prompt 工具路由规则
- `ai-rag-retrieval`：明确 `ragAvailable` 开启条件（Chroma + Embedding 可用）及与 SQL 查账的分工

## Impact

- **backend/**：`getMonthlySpendingSummary.ts` Tool、`tools/index.ts` 注册、`prompts/chat.ts` 规则、`chatAgent.ts`（无需改 ragAvailable 逻辑，仅文档）
- **frontend/**（可选）：`AiAssistantView.vue` 展示 `ragAvailable` 状态提示
- **database/**：无 schema 变更
