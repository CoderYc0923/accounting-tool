## Context

Agent Kernel（`backend/src/ai/kernel/`）与 parseAgent 当前依赖正则/关键词做意图路由和类目匹配。Chroma + embedding-2 已用于 RAG 聊天检索（`user_transactions`、`financial_knowledge`、`user_reports`），但未参与 Kernel 记账短路路径。用户希望引入统一语义层提升准确率（如「吃肯德基」→ 餐饮），同时以**规则优先、Embedding 兜底**控制 API 成本；低置信时降级 LLM（方案 A）。

约束：复用现有 `ZHIPU_API_KEY` + Chroma；无 DB 表结构变更；Chroma/Embedding 不可用时行为与现网一致。

## Goals / Non-Goals

**Goals:**

- 新增 `SemanticMatcher` 三级瀑布：L1 规则 → L2 Embedding → L3 LLM
- 离线预计算 `category_semantics` 向量；运行时仅 `embedQuery` 用户文本
- 扩展 IntentRouter（P2）与 categoryMatcher/parseAgent（P1）接入 L2
- `matchSource: semantic_embedding` 高置信时 WriteActionGate 直接 executed
- 索引脚本 + 健康检查扩展
- 语义学习闭环：L3/Preview 确认后异步提取短语扩充 `category_semantics`（用户 scoped）

**Non-Goals:**

- 每条消息全量 Embedding
- 无差别将整句用户消息 embed 进分类向量库
- 本地 Embedding 模型
- 替换现有关键词体系
- 前端 UI 变更

## Decisions

### D1: 级联而非全量语义（方案 1）

**选择**：仅 L1 不确定时调用 L2。  
**理由**：85%+ 消息 L1 已命中，避免无意义 API 调用。  
**备选**：全量语义（方案 2）— 架构更简单但成本高 5–10 倍。

### D2: 离线索引 + 单次 query embed

**选择**：`LEAF_CATEGORY_MATCH` keywords + `semanticExemplars` 在部署/脚本时写入 Chroma；运行时 1× `embedQuery`。  
**理由**：类目向量数量固定（~200 条），索引成本一次性；查询侧极便宜（0.5元/百万 tokens）。  
**备选**：每次在线 embed 关键词 — 浪费且慢。

### D3: 低置信降级 LLM（方案 A）

**选择**：`score < CATEGORY_THRESHOLD`（默认 0.72）或 top-1/top-2 分差 < 0.05 → 走 parseAgent LLM。  
**理由**：保持复杂场景准确率；L2 已拦截大部分 LLM 调用，净降本。  
**备选**：强制 Preview — 零 LLM 但 UX 差。

### D4: 新 Collection 与现有 RAG 分离

**选择**：`category_semantics`、`intent_exemplars` 独立于 `user_transactions`。  
**理由**：分类索引 vs 历史检索职责不同；互不影响 filter 逻辑。

### D5: 模块路径

```
backend/src/ai/semantic/
├── semanticMatcher.ts
├── categoryIndex.ts
├── intentIndex.ts
├── phraseExtractor.ts      # 提取可学习短语
├── semanticLearning.ts     # 异步学习闭环
├── thresholds.ts
└── types.ts
```

改动点：
- `backend/src/config/categories.ts` — 可选 `semanticExemplars`
- `backend/src/ai/langchain/categoryMatcher.ts` — L2 钩子
- `backend/src/ai/langchain/agents/parseAgent.ts` — L2 短路 + 放宽 LLM 校验
- `backend/src/ai/kernel/router/intentRouter.ts` — P2 边界意图
- `backend/src/ai/kernel/gates/writeActionGate.ts` — `semantic_embedding`
- `backend/src/ai/langchain/rag/vectorStore.ts` — Collection 常量
- `backend/src/scripts/indexCategorySemantics.ts` — 新脚本
- `backend/src/services/transactionService.ts` — 落库后触发学习
- `backend/src/ai/kernel/executors/confirmExecutor.ts` — Preview 确认后触发学习

### D6: 语义学习闭环（P2.5）

**选择**：仅在高置信落库后异步学习；提取短语而非整句；`category_semantics` + `ai_learning_rules` 双写。  
**触发**：Preview 确认 > L3(`llm`) executed > 改进后的 learnKeyword。  
**不触发**：L2 已命中、未落库、短语 <2 字、超日限流。  
**理由**：形成「越用越少 L3」飞轮，且异步不增加记账延迟；用户向量 scoped 保护隐私。  
**备选**：无学习闭环 — 仅依赖系统预置，长尾词永远走 L3。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 相似度阈值误判 | 可配置阈值；单元测试覆盖边界句；top-2 分差消歧 |
| Embedding API 延迟增加 P99 | 仅 5–15% 请求触发；超时降级 L3 |
| 索引与 DB 类目不同步 | 类目 CRUD 后触发 upsert；`semantic:index` 全量重建 |
| `isCategorySupportedByText` 否决 LLM | L3 路径放宽校验 |
| Chroma 内存压力 | 类目向量体量小（<< 交易向量） |
| 学习短语污染索引 | 短语提取 + 日限流 + 仅落库后学习；停用词过滤 |

## Migration Plan

| 阶段 | 内容 |
|------|------|
| P1 | SemanticMatcher + category 索引 + parseAgent/Gate 接入 |
| P2 | IntentRouter 边界 L2 + intent_exemplars + 学习规则向量同步 |
| P2.5 | phraseExtractor + semanticLearning 异步闭环 + learnKeyword 提炼 |
| P3 | 监控指标、ARCHITECTURE.md、semanticExemplars 配置化 |

部署：先跑 `npm run semantic:index` → 发布后端 → 验证肯德基场景。回滚：feature flag `AI_SEMANTIC_MATCHER=false` 跳过 L2。

## Open Questions

- P1 是否在 `categories.ts` 硬编码餐饮品牌范例，或单独 `semanticExemplars.json`？（建议 P1 硬编码晚餐/午餐各 5 条，P3 配置化）
- `CATEGORY_THRESHOLD` 是否暴露为 env？（建议 `AI_SEMANTIC_THRESHOLD`，默认 0.72）
- `AI_SEMANTIC_LEARN_DAILY_MAX` 默认 20 是否合适？（可后续按监控调整）
