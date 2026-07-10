## 1. Pipeline 骨架与类型（P1）

- [x] 1.1 创建 `backend/src/ai/pipeline/types.ts`：`PipelineContext`、`ResolvedContext`、`LastTopic`、`PipelineTurnResult`
- [x] 1.2 创建 `backend/src/ai/pipeline/index.ts`：`runChatTurn()` 骨架（先串联 Memory → 现有 kernel 逻辑 → Persist 钩子）
- [x] 1.3 在 `config/env.ts` 增加 `AI_TOPIC_TTL_MINUTES`（默认 45）、`AI_CONTEXT_PARSE_LLM`（默认 false）、`AI_USE_PIPELINE`（默认 true，可回退）
- [x] 1.4 更新 `backend/.env.example` 文档化新环境变量

## 2. Memory 模块（P1）

- [x] 2.1 创建 `pipeline/memory/loaders/sessionLoader.ts`：读取 `context_json`（pending/slotFill/lastTopic/rollingSummary）
- [x] 2.2 创建 `pipeline/memory/loaders/messageLoader.ts`：加载最近 `AI_CHAT_MEMORY_WINDOW` 条消息（合并查询优化）
- [x] 2.3 创建 `pipeline/memory/followUpDetector.ts`：指代词检测（其中|刚才|上面|那|继续|还有呢）
- [x] 2.4 创建 `pipeline/memory/topicExpiry.ts`：基于 `AI_TOPIC_TTL_MINUTES` 判断 `topicExpired`
- [x] 2.5 创建 `pipeline/memory/contextResolver.ts`：规则链解析（lastTopic → 指代继承 → 近几条 user 消息重建）
- [x] 2.6 创建 `pipeline/memory/index.ts`：`resolveMemory()` 统一出口
- [x] 2.7 扩展 `kernel/types.ts` 与 `conversationState.ts`：`parseContextJson` / `saveConversationState` 支持 `lastTopic`、`rollingSummary`

## 3. Intent 与 spending_detail（P1）

- [x] 3.1 创建 `pipeline/intent/detectors/spendingDetailDetector.ts`：`DETAIL_HINT` + follow-up/lastTopic → `spending_detail`
- [x] 3.2 创建 `pipeline/intent/index.ts`：`routeIntentWithContext(message, resolved, state)` 包装 `intentRouter`
- [x] 3.3 修改 `kernel/router/intentRouter.ts`：消费 `ResolvedContext`；明细跟进 MUST NOT 输出 `record`
- [x] 3.4 在 `kernel/types.ts` 增加 `spending_detail` intent kind

## 4. Execute 与 Output（P1）

- [x] 4.1 创建 `pipeline/execute/spendingDetailExecutor.ts`：按 period+category 调 `query_transactions` 并格式化
- [x] 4.2 创建 `pipeline/execute/registry.ts` 与 `pipeline/execute/adapters/kernelBridge.ts`：委托现有 kernel executors
- [x] 4.3 创建 `pipeline/output/clarifyComposer.ts` 与 `prompts/clarifyTemplates.ts`：过期/歧义简短澄清
- [x] 4.4 修改 `kernel/composer/responseComposer.ts`：支持 `clarify` 类型；查账跟进禁用记账 slot_fill 话术
- [x] 4.5 在 `chatTurn` / `pipeline/index.ts` 接入 `spending_detail` 与 ambiguous 澄清分支

## 5. Persist 与 lastTopic 写回（P1）

- [x] 5.1 创建 `pipeline/persist/topicTracker.ts`：查账/分析/明细成功后更新 `lastTopic`
- [x] 5.2 创建 `pipeline/persist/index.ts`：`persistTurn()` 统一写 messages + context_json
- [x] 5.3 修改 `orchestrator.ts`：Kernel 启用时调用 `pipeline.runChatTurn`（保留 `AI_USE_PIPELINE` 回退）

## 6. Pipeline 完整编排（P2）

- [x] 6.1 创建 `pipeline/execute/index.ts`、`pipeline/output/index.ts`：完整六阶段编排
- [x] 6.2 创建 `pipeline/execute/adapters/chatAgentAdapter.ts`：general 降级，注入 `recentMessages` + `rollingSummary`
- [x] 6.3 创建 `pipeline/prompts/index.ts`、`pipeline/llm/index.ts`：LLM 路径边界（chatAgent 适配）
- [x] 6.4 将 `kernel/chatTurn.ts` 改为薄委托 `pipeline.runChatTurn`（保留 re-export 兼容）
- [x] 6.5 更新 `backend/src/ai/index.ts` 导出 `runChatTurn`（可选）

## 7. 滚动摘要（P2）

- [x] 7.1 创建 `pipeline/memory/summaryRollup.ts`：消息数 > `AI_CHAT_MEMORY_WINDOW` 时异步更新 `rollingSummary`
- [x] 7.2 在 `persistTurn` 末尾触发 `scheduleSummaryRollup`（非阻塞）
- [x] 7.3 修改 `chatAgentAdapter`：prompt 上下文含 `rollingSummary` 字段

## 8. 测试与文档（P1–P2）

- [x] 8.1 `pipeline/memory/contextResolver.test.ts`：指代继承、TOPIC_TTL 过期、历史重建
- [x] 8.2 `pipeline/intent/spendingDetailDetector.test.ts`：午餐明细不判 record
- [x] 8.3 集成场景：「本月消费分析」→ 切会话 →「其中午餐罗列明细」→ 返回明细列表
- [x] 8.4 `npm test` 全通过
- [x] 8.5 新增 `docs/superpowers/specs/2026-07-10-agent-memory-context-pipeline-design.md`（与 design.md 同步）
- [x] 8.6 更新 `ARCHITECTURE.md`：Pipeline 六阶段目录与数据流图

## 9. 可选增强（P3）

- [x] 9.1 创建 `pipeline/llm/contextParseAdapter.ts`：`AI_CONTEXT_PARSE_LLM=true` 时轻量 JSON 槽位解析
- [x] 9.2 Memory 合并 DB 查询与 session 级短缓存（测试环境跳过）
