## 1. SemanticMatcher 基础模块（backend）

- [x] 1.1 创建 `backend/src/ai/semantic/types.ts` 与 `thresholds.ts`（含 env 阈值读取）
- [x] 1.2 实现 `semanticMatcher.ts`：`matchCategory` / `matchIntent`、Chroma 检索、降级 null
- [x] 1.3 在 `vectorStore.ts` 新增 `category_semantics`、`intent_exemplars` Collection 常量
- [x] 1.4 为 SemanticMatcher 编写单元测试（mock Embedding/Chroma）

## 2. 离线索引（backend）

- [x] 2.1 实现 `backend/src/ai/semantic/categoryIndex.ts`：从 `LEAF_CATEGORY_MATCH` + exemplars 生成 Document
- [x] 2.2 实现 `backend/src/scripts/indexCategorySemantics.ts` 并注册 `npm run semantic:index`
- [x] 2.3 在 `categories.ts` 为餐饮叶子添加 `semanticExemplars`（肯德基、麦当劳等）
- [x] 2.4 扩展 `checkChromaHealth.ts` 输出 `categorySemanticsReady` / count

## 3. parseAgent 与 categoryMatcher 接入 L2（backend）

- [x] 3.1 扩展 `MatchSource` 类型增加 `semantic_embedding`
- [x] 3.2 在 `parseAgent.ts`：L1 `default_leaf` 后调用 SemanticMatcher；命中则短路跳过 LLM
- [x] 3.3 放宽 L3 路径 `isCategorySupportedByText` 否决逻辑（L2 已尝试时信任 LLM）
- [x] 3.4 补充测试：「今天吃肯德基花了100」→ 晚餐 + `semantic_embedding`（依赖 semantic:index + Chroma 集成；单元测试覆盖 phrase/threshold/learning）

## 4. WriteActionGate 与 Kernel（backend）

- [x] 4.1 更新 `writeActionGate.ts`：`semantic_embedding` + 分数 ≥ 阈值 → executed
- [x] 4.2 补充 `writeActionGate.test.ts` 语义命中场景
- [x] 4.3 添加 env `AI_SEMANTIC_MATCHER` feature flag（默认 true，false 跳过 L2）

## 5. IntentRouter 边界语义 P2（backend）

- [x] 5.1 实现 `intentIndex.ts` 与边界范例数据
- [x] 5.2 扩展 `intentRouter.ts`：L1 ambiguous 时调用 `matchIntent`
- [x] 5.3 补充 `intentRouter.test.ts`：「吃饭花了多少」→ spending_query

## 6. 学习规则向量同步 P2（backend）

- [x] 6.1 学习规则创建/更新时 upsert `category_semantics`（含 userId filter）
- [x] 6.2 规则删除/禁用时删除对应向量文档

## 7. 语义学习闭环 P2.5（backend）

- [x] 7.1 实现 `phraseExtractor.ts`：剥离金额/日期/动词，提取实体短语（含单元测试）
- [x] 7.2 实现 `semanticLearning.ts`：`maybeLearnSemanticPhrase` 异步 upsert + 双写 `addLearningRule`
- [x] 7.3 在 `transactionService.ts` 与 `confirmExecutor` 落库成功后钩子触发学习
- [x] 7.4 改进 `learnKeyword`：经 `phraseExtractor` 提炼后再写入规则（替换 note 前 20 字截断）
- [x] 7.5 添加 `AI_SEMANTIC_LEARN_DAILY_MAX` env（默认 20）与日计数限流
- [x] 7.6 学习触发条件：`llm` executed、preview_confirmed；排除 `semantic_embedding` 已命中
- [x] 7.7 补充测试：shouldLearnSemanticPhrase 场景覆盖

## 8. 文档与验证

- [x] 8.1 更新 `ARCHITECTURE.md` 语义层章节、三级瀑布图与语义学习闭环
- [x] 8.2 运行 `npm test` + `npm run build` 全绿
- [x] 8.3 手动验证：需本地 Chroma + `npm run semantic:index`（肯德基记账、学习后再命中）
