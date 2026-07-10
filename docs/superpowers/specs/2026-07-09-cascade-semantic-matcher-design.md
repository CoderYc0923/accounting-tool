# 级联语义层（Cascade Semantic Matcher）设计

> 日期：2026-07-09  
> 变更：`cascade-semantic-matcher`  
> 状态：已批准（方案 1 + A + 语义学习闭环 P2.5）
> 决策：方案 1 级联语义层 + 低置信降级 LLM（A）

## 背景与问题

当前 Agent Kernel 路径：

| 环节 | 机制 | 缺口 |
|------|------|------|
| IntentRouter | 正则 + 关键词 | 「吃饭花了多少」vs「吃饭花了50」边界句偶发误判 |
| categoryMatcher | 子串关键词 + 时段 | 「肯德基」「麦当劳」等品牌词未覆盖 → `default_leaf` |
| RAG Embeddings | 仅 general 聊天检索 | **不参与** Kernel 记账短路路径 |
| LLM 兜底 | parseAgent 结构化输出 | 成本高；且 `isCategorySupportedByText` 可能否决 LLM 结果 |

用户确认目标：**两层都做（意图 + 类目）**、**规则优先以控成本**、**Embedding 失败时降级 LLM**。

## 决策摘要

| 维度 | 决策 |
|------|------|
| 架构 | **三级瀑布**：L1 规则 → L2 Embedding → L3 LLM |
| 语义层 | 统一 `SemanticMatcher`，Router 与 Matcher 共用 |
| 向量索引 | 离线预计算类目语义；运行时仅 `embedQuery` 用户文本 1 次 |
| 成本 | L2 仅处理 L1 不确定消息（预估 5–15%）；embedding-2 ≈ 0.5元/百万 tokens |
| 低置信 | 相似度 < 阈值 → **降级 LLM**（保留 parseAgent） |
| 语义学习 | L3 落库 / Preview 确认后 **异步**提取短语写入 `category_semantics`，越用越少走 L3 |
| 不可用 | 无 Chroma/Key → 跳过 L2，行为与现网一致 |

## 整体架构

```
用户消息
    │
    ▼
┌─────────────────────────────────────┐
│  L1  Rules（免费，现有逻辑）          │
│  • IntentRouter: 正则/关键词          │
│  • categoryMatcher: 子串/时段/学习规则 │
└──────────────┬──────────────────────┘
               │ uncertain / default_leaf / boundary
               ▼
┌─────────────────────────────────────┐
│  L2  SemanticMatcher（低成本）        │
│  • embedQuery(userText) — 1× API    │
│  • Chroma cosine — category_semantics│
│  • 可选 intent_exemplars             │
└──────────────┬──────────────────────┘
               │ score < threshold
               ▼
┌─────────────────────────────────────┐
│  L3  LLM（parseAgent / Planner）     │
│  现有 glm-4-flash 结构化解析          │
└─────────────────────────────────────┘
```

### 新模块布局

```
backend/src/ai/semantic/
├── semanticMatcher.ts      # 统一入口：matchIntent / matchCategory
├── categoryIndex.ts        # 离线索引：LEAF_CATEGORY_MATCH → Chroma
├── intentIndex.ts          # 可选：意图边界范例
├── phraseExtractor.ts      # 从用户句提取可学习短语（肯德基，非整句）
├── semanticLearning.ts     # 落库后异步学习闭环
├── thresholds.ts           # 相似度阈值与配置
└── types.ts
```

### Chroma Collections

| Collection | 用途 | 索引时机 |
|------------|------|----------|
| `category_semantics` | 叶子类目语义向量 | initDb / 类目变更 / 脚本 |
| `intent_exemplars` | 记账 vs 查账边界句 | 部署时一次性 |
| 现有三个 Collection | 不变 | — |

`category_semantics` 文档结构：

```typescript
interface CategorySemanticDoc {
  categoryId: string;
  categoryName: string;       // 叶子名，如「晚餐」
  parentCategoryName?: string;
  phrase: string;             // 索引短语，如「肯德基」「吃饭」「外卖」
  source: 'keyword' | 'exemplar' | 'learning_rule' | 'learned_phrase';
  userId?: string;            // 用户学习规则 / 语义学习；系统类目无 userId
}
```

每个 `LEAF_CATEGORY_MATCH` 关键词 + 人工范例句（如「吃肯德基」「麦当劳」）各生成一条向量。

> **与 `user_transactions` 分离**：`category_semantics` 用于**分类**；交易 RAG 用于**查历史**。不得将未落库对话或无差别整句写入分类索引。

## L1 规则层（保持不变）

现有逻辑不改行为，仅增加**触发 L2 的条件**：

### IntentRouter 触发 L2

| 条件 | 说明 |
|------|------|
| `detectMessageIntent` 返回 general 且文本含金额或消费动词 | 边界：可能记账也可能查账 |
| record medium + 含 QUERY_INDICATORS 子串 | 「吃饭花了多少」类 |
| 显式 `ambiguous_intent` 标记（Detector 扩展） | 可逐步注册 |

L1 高置信（destructive、budget、confirm、明确 record/query）**不调用** L2。

### categoryMatcher 触发 L2

| 条件 | 说明 |
|------|------|
| `matchCategoryFromText` 返回 `default_leaf` | 关键词未命中 |
| `matchSource === 'parent_then_leaf'` 且子叶未消解 | 一级命中但叶子不明 |
| 学习规则未命中 | — |

L1 强匹配（`leaf_keyword`、`leaf_time`、`learning_rule`）**不调用** L2。

## L2 SemanticMatcher

### matchCategory

```typescript
interface SemanticCategoryMatch {
  categoryId: string;
  categoryName: string;
  parentCategoryName?: string;
  score: number;           // 0–1 cosine similarity
  matchedPhrase: string;   // 索引侧命中的短语
  matchSource: 'semantic_embedding';
}

async function matchCategory(
  userId: string,
  text: string,
  typeHint?: 'expense' | 'income'
): Promise<SemanticCategoryMatch | null>
```

流程：

1. `isChromaAvailable()` && `createPlatformEmbeddings()` — 否则返回 null
2. `embedQuery(text)` — **唯一运行时 Embedding API 调用**
3. 检索 `category_semantics`：`filter: { userId: null }` OR `userId`（用户学习规则向量）
4. 取 top-1；若 `score >= CATEGORY_THRESHOLD`（默认 **0.72**）返回结果
5. 若 top-1 与 top-2 分差 < `AMBIGUITY_MARGIN`（默认 **0.05**）→ 视为不确定，返回 null（交 L3）

### matchIntent

```typescript
type SemanticIntentKind = 'record' | 'spending_query';

async function matchIntent(text: string): Promise<{
  kind: SemanticIntentKind;
  confidence: 'medium' | 'high';
  score: number;
} | null>
```

检索 `intent_exemplars`（预置 20–30 条边界句），同样阈值策略。命中后 Router 提升 confidence 或纠正 kind。

### 时段辅助（不额外调 API）

L2 类目命中后，若多个餐饮叶子分数接近，用现有 `extractDayPartFromText` + `referenceTime` 消歧（复用 categoryMatcher 时段逻辑，不新增 Embedding 调用）。

## L3 LLM 降级（方案 A）

L2 返回 null 或 score 不足时：

- **类目**：走现有 `parseAgent` LLM 链（不变）
- **意图**：走现有 `generalExecutor` / Planner（不变）

**移除或放宽** `isCategorySupportedByText` 对 LLM 结果的否决：当 LLM 来源且 L2 已尝试过，信任 LLM 输出（避免「肯德基→晚餐」被关键词校验打回）。

## WriteActionGate 调整

| matchSource | Gate 行为 |
|-------------|-------------|
| `leaf_keyword` / `leaf_time` / `learning_rule` | executed（不变） |
| **`semantic_embedding`** 且 score ≥ threshold | **executed**（新增） |
| `default_leaf` | preview（不变） |
| `llm` | 按现有规则；高置信叶子可 executed |

Router confidence medium 仍 → preview（不变）。

## 语义学习闭环（P2.5）

L3 或用户确认后，将**可复用短语**异步写入 `category_semantics`，使同类表述下次 L2 命中、跳过 L3。

### 流程

```
L3 LLM → 晚餐 ✅ 落库 / Preview 用户确认
              │
              ▼ 异步（不阻塞响应）
    extractLearnablePhrase("今天吃肯德基花了100") → "肯德基"
              │
              ▼
    upsert category_semantics (userId, categoryId, phrase, learned_phrase)
    + addLearningRule(userId, "肯德基", categoryId)   // L1 子串双写
```

### 触发条件（满足任一）

| 触发 | 条件 | 优先级 |
|------|------|--------|
| Preview 确认 | `ConfirmExecutor` 落库成功 | 最高（用户强信号） |
| L3 直接落库 | `matchSource === 'llm'` 且 Gate = executed | 高 |
| 现有 learnKeyword | 落库成功，但须先经 `phraseExtractor` 提炼 | 中 |

**不触发**：L2 已 `semantic_embedding` 命中（无需重复学习）、`default_leaf` preview 未确认、解析失败、短语过短（<2 字）或命中停用词（「今天」「花了」等）。

### 短语提取（phraseExtractor）

从用户原文剥离金额、日期、记账动词，保留实体/品牌/地点：

| 输入 | 提取结果 |
|------|----------|
| 今天吃肯德基花了100 | 肯德基 |
| 瑞幸咖啡28 | 瑞幸 |
| 公司楼下食堂15 | 公司楼下食堂 |

实现：规则剥离（金额正则、相对日期、RECORD_VERBS）+ 可选 LLM 已解析的 `note` 字段辅助；**禁止**将整句原样索引。

### 异步学习与成本控制

- `maybeLearnSemanticPhrase()` 在 `createTransaction` / `executeRecordFromPreview` 成功后 `setImmediate` 或队列异步执行
- 每次学习 = 1× `embedDocuments([phrase])`（2–5 字，极便宜）
- 限流：`AI_SEMANTIC_LEARN_DAILY_MAX`（默认 20 条/用户/天）
- 去重：同 `userId + phrase` 已存在则更新 `categoryId` 与向量，不重复插入
- Chroma/Embedding 失败：仅写 `ai_learning_rules`（L1 仍可命中），记 warn

### L1 与 L2 双通道命中

学习后同一短语可通过两条路径命中：

1. **L1** `ai_learning_rules` 子串 `includes("肯德基")`
2. **L2** `category_semantics` 用户向量 cosine 相似（「肯德基套餐」「KFC」等变体）

### 隐私与边界

- 用户学习向量带 `userId` metadata，检索时 `filter: 系统 OR 当前用户`
- 不向全局索引写入用户专属短语（除非未来显式「贡献范例」功能）
- 不索引 preview 拒绝、取消、或仅 slot_fill 未落库的句子

## 离线索引与同步

### 索引来源

1. **系统类目**：`LEAF_CATEGORY_MATCH` 全部 keywords + 新增 `semanticExemplars` 配置字段（可选，如晚餐加「肯德基」「麦当劳」「沙县小吃」）
2. **用户学习规则**：`ai_learning_rules` 新增/更新时 upsert 对应向量（`userId` 过滤）
3. **用户自定义类目**：创建类目时索引类目名 + 同义词（可选）

### 脚本

- `npm run semantic:index` — 全量重建 `category_semantics`
- `initDb` / `migrateDb` 后可选自动触发
- `checkChromaHealth` 增加 `categorySemanticsReady` 计数检查

## 成本模型

| 路径 | 触发比例（估） | API 成本 |
|------|----------------|----------|
| L1 命中 | ~85% | 0 |
| L2 命中 | ~10% | 1× embedding/query ≈ 可忽略 |
| L3 LLM | ~5% | glm-4-flash（较贵） |

对比现状：「肯德基」类句子 100% 走 L3 LLM → 改后多数走 L2，**降低 LLM 调用量**。

## 降级与容错

| 条件 | 行为 |
|------|------|
| 无 `ZHIPU_API_KEY` | 跳过 L2，L1→L3 |
| Chroma 不可用 | 同上 |
| Embedding API 超时/失败 | 记录 warn，降级 L3 |
| 索引为空 | 跳过 L2 |

## 测试场景

| 输入 | L1 | L2 期望 | Gate |
|------|-----|---------|------|
| 奶茶18 | 命中 leaf_keyword | 跳过 | executed |
| 今天吃肯德基花了100 | default_leaf | 晚餐/午餐 semantic | executed |
| 麦当劳35 | default_leaf | 晚餐 semantic | executed |
| 昨天花了50吃饭 | leaf_time | 跳过 | executed |
| 吃饭花了多少 | 边界 | spending_query semantic | 查账路径 |
| 随便记一笔20 | default_leaf | null | preview → 可 L3 |

### 语义学习闭环

| 事件 | 期望 |
|------|------|
| 首次「沙县小吃25」走 L3→午餐落库 | 异步学习短语「沙县小吃」 |
| 再次「沙县25」 | L2 命中用户向量，跳过 L3 |
| Preview 确认「汉堡王40→晚餐」 | 学习「汉堡王」 |
| L2 已命中「肯德基」 | 不重复写入 |

## 迁移计划

| 阶段 | 交付 |
|------|------|
| **P1** | `SemanticMatcher` + `category_semantics` 索引 + categoryMatcher/parseAgent 接入 + Gate 扩展 |
| **P2** | IntentRouter 边界意图 L2 + `intent_exemplars` + 学习规则向量同步 |
| **P2.5** | `phraseExtractor` + `semanticLearning` 异步闭环 + learnKeyword 提炼 + 日限流 |
| **P3** | `semanticExemplars` 配置化、监控指标（L1/L2/L3/Learn 命中率）、ARCHITECTURE.md |

## 非目标

- 每条消息全量 Embedding（方案 2）
- 本地 Embedding 模型部署（方案 3）
- 替换现有关键词体系
- 无差别将每条用户消息 embed 进向量库
- 前端 UI 变更

## 与现有模块关系

| 现有 | 角色 |
|------|------|
| `categoryMatcher.ts` | L1 主逻辑；L2 入口 |
| `parseAgent.ts` | L3；L2 命中时短路 |
| `intentRouter.ts` | L1；P2 接 L2 |
| `writeActionGate.ts` | 认可 `semantic_embedding` |
| `rag/vectorStore.ts` | 新增 Collection 常量 |
| `embeddings.ts` | L2 复用，无改动 |
| `transactionService.ts` / `confirmExecutor` | 落库后触发 `maybeLearnSemanticPhrase` |
| `aiService.addLearningRule` | 与向量 upsert 双写 |
