## Why

用户在 AI 快捷问答（`/api/ai/chat/quick`）或 AI 助手页输入「今天花了7块钱吃了个中饭」时，模型会回复「已记录」，但 **并未写入 `transactions` 表**。Chat Agent 仅有查询类 SQL Tools，缺少落账能力，导致「说已记、实际未记」的体验断裂，与产品「AI 全自动智能记账」定位不符。

## What Changes

- 为 Chat Agent 新增 **`create_transaction` Tool**：识别记账意图后调用 `parseAgent` 解析并写入账单
- 更新对话 Prompt：**仅当 Tool 成功返回后才允许回复「已记录」**；解析失败时引导用户补充信息
- 扩展 `/api/ai/chat` 与 `/api/ai/chat/quick` 响应，可选返回 `transactionCreated` 元数据（账单 id、金额、类目、日期）
- 前端 `AiQuickAsk` 与 `AiAssistantView`：落账成功时 Toast 提示，并触发首页/账单缓存刷新（若适用）
- 落账后异步触发 RAG 索引（与手动记账一致）

## Capabilities

### New Capabilities

（无新增独立 capability；行为归入现有 AI 对话与 Agent 平台）

### Modified Capabilities

- `ai-agent-platform`：Chat Agent SHALL 暴露 `create_transaction` Tool，并在记账场景下实际持久化账单
- `ai-chat-assistant`：对话 API 在落账成功时 SHALL 返回结构化 `transactionCreated`；前端 SHALL 向用户反馈落账结果

## Impact

- **backend/**：`backend/src/ai/langchain/tools/createTransaction.ts`（新）、`chatAgent.ts`、`prompts/chat.ts`、`orchestrator.ts`、`routes/ai.ts` 响应类型
- **frontend/**：`frontend/src/api/index.ts`、`AiQuickAsk.vue`、`AiAssistantView.vue`；可选 `useDashboardCache` 失效
- **database/**：无 schema 变更（复用现有 `transactions` 表）
- **API**：`POST /api/ai/chat`、`POST /api/ai/chat/quick` 响应体向后兼容扩展（新增可选字段）
