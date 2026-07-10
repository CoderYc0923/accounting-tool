## Why

Agent Kernel 的意图路由与类目匹配目前完全依赖正则和关键词子串匹配，无法识别「吃肯德基」与「吃饭/餐饮」的语义关联，导致误落 `default_leaf`（日用品）并触发不必要的 Preview 或 LLM 调用。引入**级联语义层**（规则优先、Embedding 兜底、LLM 末级降级）可在控制 API 成本的同时提升记账准确率，并为未来扩展统一语义基础设施。

## What Changes

- 新增 `SemanticMatcher` 统一语义服务，供 IntentRouter 与 categoryMatcher 在 L1 规则不确定时调用
- 新增 Chroma Collection `category_semantics`（及可选 `intent_exemplars`），部署/类目变更时离线索引类目关键词与范例句
- 扩展 `categoryMatcher`：L1 关键词 → L2 embedding 相似度 → L3 保留现有 LLM 兜底（parseAgent）
- 扩展 IntentRouter：边界意图（记账 vs 查账歧义）在 L1 无法判定时走 L2 语义分类
- 新增 `matchSource: 'semantic_embedding'`，高置信语义命中时 Gate 可直接 executed
- 新增类目语义索引脚本与健康检查项；Chroma/Embedding 不可用时优雅降级为现有 L1+L3 路径
- **语义学习闭环（P2.5）**：L3 落库或 Preview 确认后异步提取短语（如「肯德基」）写入 `category_semantics`，并双写 `ai_learning_rules`，使同类表述下次 L2 命中、减少 L3
- 补充单元测试与 E2E 场景（肯德基、麦当劳等品牌餐饮、边界查账句、学习后再命中）

## Capabilities

### New Capabilities

- `ai-semantic-matcher`: 级联语义匹配服务、类目/意图向量索引、相似度阈值与降级策略

### Modified Capabilities

- `ai-agent-kernel`: IntentRouter 在 L1 不确定时调用 SemanticMatcher；WriteActionGate 认可 `semantic_embedding` 为高置信 matchSource
- `ai-agent-platform`: parseAgent 流水线在 L2 语义命中时跳过 LLM；新增 matchSource 与降级行为
- `ai-rag-retrieval`: 新增 `category_semantics`（及可选 `intent_exemplars`）Collection 与索引/同步要求

## Impact

- **backend/**: `backend/src/ai/semantic/`（新模块）、`categoryMatcher.ts`、`parseAgent.ts`、`kernel/router/`、`rag/vectorStore.ts`、索引脚本
- **frontend/**: 无变更（行为对用户透明）
- **database/**: 无表结构变更；`ai_learning_rules` 与 `category_semantics` 双写同步（落库后异步学习）
- **基础设施**: 依赖现有 Chroma + `ZHIPU_API_KEY`（embedding-2）；无新外部服务
