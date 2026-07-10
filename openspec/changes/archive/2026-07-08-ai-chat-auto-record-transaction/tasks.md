## 1. 后端 — 落账 Tool 与共享写入

- [ ] 1.1 新增 `backend/src/ai/langchain/tools/createTransaction.ts`：`create_transaction` Tool，内部调用 `runParseAgent`，校验 amount/categoryId 后 INSERT `transactions`
- [ ] 1.2 提取或复用账单插入逻辑（与 `routes/transactions.ts` POST 一致：scope=personal、异步 `indexTransactionById`）
- [ ] 1.3 在 `backend/src/ai/langchain/tools/index.ts` 导出 `createCreateTransactionTool`

## 2. 后端 — Chat Agent 与 API 响应

- [ ] 2.1 在 `chatAgent.ts` 注册 `create_transaction` Tool；开启 `returnIntermediateSteps` 或等价机制提取落账结果
- [ ] 2.2 更新 `backend/src/ai/langchain/prompts/chat.ts`：陈述消费时必须调 Tool；禁止 Tool 未成功时声称已记录
- [ ] 2.3 扩展 `ChatAgentResult` / `ChatResponse` 与 `orchestrator.ts`，透传 `transactionCreated`
- [ ] 2.4 更新 `orchestrateChatStream` 的 `done` 事件携带 `transactionCreated`

## 3. 前端 — 类型与 UI 反馈

- [ ] 3.1 更新 `frontend/src/api/index.ts` 中 chat/quick 响应 TypeScript 类型，增加可选 `transactionCreated`
- [ ] 3.2 `AiQuickAsk.vue`：落账成功时 `showToast`（金额 + 类目），并调用 dashboard 缓存失效
- [ ] 3.3 `AiAssistantView.vue`：同上落账反馈；SSE `done` 事件解析 `transactionCreated`

## 4. 验证

- [ ] 4.1 手动验证：`POST /api/ai/chat/quick` 发送「今天花了7块钱吃了个中饭」→ 响应含 `transactionCreated` → `GET /api/transactions` 可见新记录
- [ ] 4.2 手动验证：纯查询「本月花了多少」→ 无 `transactionCreated`、无新账单
- [ ] 4.3 手动验证：无金额「今天吃了中饭」→ 无落账、回复引导补充金额
