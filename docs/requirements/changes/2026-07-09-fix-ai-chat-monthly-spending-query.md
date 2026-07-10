# AI 助手月度查账修复

| 字段 | 值 |
|------|-----|
| **变更 ID** | `fix-ai-chat-monthly-spending-query` |
| **归档日期** | 2026-07-09 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `ai-chat-assistant`、`ai-agent-platform`、`ai-rag-retrieval` |

## 背景

用户问「本月花了多少」时 AI 返回 0 元，但数据库有真实支出。Agent 可能未调用 SQL Tool 或误用明细查询自行求和。用户也不清楚 `ragAvailable` 含义。

## 变更内容

- 新增 `get_monthly_spending_summary` SQL 聚合 Tool
- 新增 `spendingPeriod` 服务端时间解析（上周/近7天/今年等）
- 强化 Chat Prompt 查账工具路由（A–H 场景）
- 前端 `ragAvailable: false` 时展示 notice-bar
- 单元测试 `spendingPeriod.test.ts`（27 用例）

## 交付物

- `getMonthlySpendingSummary.ts`、`spendingPeriod.ts`
- `getCategoryBreakdown` 接入统一时间参数
- `prompts/chat.ts` 查账路由表
- `AiAssistantView.vue` RAG 提示
- `npm test` spendingPeriod 场景测试

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | Tool、Prompt、utils、测试 |
| frontend/ | AiAssistantView ragAvailable 提示 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-09-fix-ai-chat-monthly-spending-query/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-09-fix-ai-chat-monthly-spending-query/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-09-fix-ai-chat-monthly-spending-query/tasks.md) |
