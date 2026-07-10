## Context

当前 AI 对话经 `orchestrator` → `kernel.chatTurn()`，Kernel 的 `loadConversationState` 仅加载 `pending`/`slotFill`，`routeIntent` 主要依据本轮文本。`chatAgent` 虽有 `AI_CHAT_MEMORY_WINDOW=20` 条历史，但 Kernel 主路径不消费。用户切回历史会话追问「其中午餐罗列明细」时，「午餐」触发 `RECORD_HINT`，缺金额走 slot_fill，回复「请问具体金额是多少？」。

已确认参数：

| 参数 | 值 | 说明 |
|------|-----|------|
| `AI_TOPIC_TTL_MINUTES` | **45**（默认） | 与 `AI_PENDING_TTL_MINUTES` 一致 |
| `AI_CHAT_MEMORY_WINDOW` | **20**（已有） | 近期原文窗口 |
| 滚动摘要 | 消息数 **> 20** | 更早消息滚入 `context_json.rollingSummary`，异步更新 |

目标 Pipeline：

```
用户输入 → Memory → Intent → Execute（确定性）/ Prompts+LLM（降级）
         → Output → Persist（messages + lastTopic + summary）
```

## Goals / Non-Goals

**Goals:**

- 引入可插拔 `pipeline/` 目录，每阶段高内聚、阶段间仅通过 `PipelineContext` / `ResolvedContext` 通信
- Memory 模块输出结构化 `ResolvedContext`，意图路由与执行器消费同一上下文
- 修复跟进追问（spending_detail、指代、过期澄清）
- `kernel/` 保留为 Execute 阶段插件，渐进迁移，不破坏现有 Gate/Executor 测试
- 历史会话切回可从 DB 重建 `lastTopic`

**Non-Goals:**

- 不将全量对话默认切到 chatAgent（成本与可控性）
- 不在 Memory 必经路径默认调用 RAG（RAG 仍在 LLM Execute 插件内按需）
- 不新增 DB 表（`rollingSummary` 存 `context_json`）
- 本变更不改造前端 API 契约

## Decisions

### D1：Pipeline 目录与阶段划分

在 `backend/src/ai/pipeline/` 按阶段建目录，每阶段暴露单一入口函数，通过 `types.ts` 共享契约：

```
backend/src/ai/
├── pipeline/                          # 对话主路径（新增）
│   ├── index.ts                       # runChatTurn() — 唯一编排入口
│   ├── types.ts                       # PipelineContext, ResolvedContext, StageResult
│   ├── memory/
│   │   ├── index.ts                   # resolveMemory()
│   │   ├── contextResolver.ts         # 规则链：lastTopic → 指代 → 历史扫描
│   │   ├── followUpDetector.ts        # 指代词检测
│   │   ├── topicExpiry.ts             # TOPIC_TTL 判断
│   │   ├── summaryRollup.ts           # 超窗口滚动摘要（异步触发）
│   │   └── loaders/
│   │       ├── sessionLoader.ts       # context_json + rollingSummary
│   │       └── messageLoader.ts       # 最近 N 条（合并查询）
│   ├── intent/
│   │   ├── index.ts                   # routeIntentWithContext()
│   │   └── detectors/
│   │       └── spendingDetailDetector.ts
│   ├── execute/
│   │   ├── index.ts                   # runExecutors()
│   │   ├── registry.ts                # 可插拔 Executor 注册表
│   │   ├── spendingDetailExecutor.ts  # SQL 明细
│   │   └── adapters/
│   │       ├── kernelBridge.ts        # 委托现有 kernel executors
│   │       └── chatAgentAdapter.ts    # general 降级
│   ├── prompts/
│   │   ├── index.ts                   # buildPromptContext() — 仅 LLM 路径
│   │   └── clarifyTemplates.ts        # 澄清话术模板
│   ├── llm/
│   │   ├── index.ts                   # invokeLlm() — 统一 LLM 调用边界
│   │   └── contextParseAdapter.ts     # 可选：轻量 JSON 槽位解析（默认关闭）
│   ├── output/
│   │   ├── index.ts                   # composeOutput()
│   │   └── clarifyComposer.ts         # clarify 类型回复
│   └── persist/
│       ├── index.ts                   # persistTurn()
│       ├── topicTracker.ts            # 写回 lastTopic
│       └── messageStore.ts            # 消息持久化（复用 prismaMessageHistory）
├── kernel/                            # 保留 — Execute 插件实现细节
├── langchain/                         # 保留 — LLM/Tools/RAG
├── parse/                             # 保留
├── semantic/                          # 保留
└── orchestrator.ts                    # → pipeline.runChatTurn()
```

**阶段契约（低耦合）：**

| 阶段 | 输入 | 输出 | 可替换点 |
|------|------|------|----------|
| Memory | `userId, sessionId, message, entry` | `ResolvedContext` | 换 loader、加 Redis 缓存 |
| Intent | `message, ResolvedContext, ConversationState` | `RoutedIntent[]` | 注册新 detector |
| Execute | `intents, ResolvedContext` | `ExecutionResult[]` | registry 注册新 executor |
| Prompts+LLM | 仅 `general` / 可选 context parse | `ExecutionResult` 或文本 | 换模型、换 Agent |
| Output | `ExecutionResult[]` | `reply, actionResults` | 模板 / LLM polish |
| Persist | 全上下文 | DB 写入 | 换存储后端 |

`kernel/chatTurn.ts` 在 P1 末尾变为：

```ts
export { runChatTurn as chatTurn } from '../pipeline/index.js';
```

保留 re-export 以兼容现有 import。

### D2：ResolvedContext 与 context_json 扩展

`context_json` 扩展字段（向后兼容，旧 session 空对象即可）：

```ts
interface SessionContextJson {
  pending?: PendingAction;
  slotFill?: SlotFillState;
  lastTopic?: {
    intent: 'spending_analysis' | 'spending_query' | 'spending_detail' | 'record' | 'general';
    period?: string;           // 如 "month:2026-07"
    category?: string;         // 如 "午餐"
    updatedAt: string;         // ISO
  };
  rollingSummary?: string;
  rollingSummaryUpTo?: string; // 最后纳入摘要的 message id
}
```

`ResolvedContext`（Memory 输出，不落库）：

```ts
interface ResolvedContext {
  sessionId: string;
  entry: 'ai_tab' | 'quick_ask';
  lastTopic?: SessionContextJson['lastTopic'];
  isFollowUp: boolean;
  isAmbiguous: boolean;
  topicExpired: boolean;
  recentMessages: BaseMessage[];  // 最多 AI_CHAT_MEMORY_WINDOW 条
  rollingSummary?: string;
}
```

`quick_ask` entry：`isFollowUp=false`，不加载历史，不继承 lastTopic。

### D3：Memory 解析链（快 → 慢）

1. 读 `context_json.lastTopic` + `rollingSummary`
2. `followUpDetector`：指代词（其中|刚才|上面|那|继续|还有呢）
3. `topicExpiry`：`now - lastTopic.updatedAt > AI_TOPIC_TTL_MINUTES`
4. 若 followUp + 未过期：从 lastTopic 继承 period/category/intent
5. 若 followUp + 过期 + 无法从本轮确定槽位 → `isAmbiguous=true`（Output 走澄清）
6. 规则扫描最近 3～5 条 user 消息重建 lastTopic（历史切回、context_json 空时）
7. （P2 可选）`contextParseAdapter`：JSON schema 仅填槽位，`AI_CONTEXT_PARSE_LLM=false` 默认关
8. 仍 ambiguous → 最多一次 `clarify` 输出

澄清模板示例：

- 过期：「上次聊的消费分析已有一段时间了。您是想查**本月午餐明细**，还是记一笔午餐？」
- 歧义：「您是想**罗列本月午餐账单**，还是**记一笔午餐**？」

### D4：意图优先级修正

在 `intent/routeIntentWithContext()` 中：

- `DETAIL_HINT`（明细|罗列|列出|清单）+ (`isFollowUp` 或 `lastTopic.intent` 含 spending) → `spending_detail` **high**
- 同上场景 **MUST NOT** 输出 `record`
- `lastTopic.category` + 用户提类目 → 继承到 spending_detail / spending_query

新增 `spending_detail` Executor：调用 `query_transactions` + `get_category_breakdown` 格式化列表。

### D5：滚动摘要策略

触发条件：会话消息总数 > `AI_CHAT_MEMORY_WINDOW`。

行为：

1. 取「最旧且不在最近 N 条内」的消息块（批量，如每 10 条）
2. 异步调用轻量 LLM 或规则拼接，追加到 `rollingSummary`（非阻塞当前轮）
3. 更新 `rollingSummaryUpTo` 防止重复摘要
4. LLM 路径（chatAgent）注入：`rollingSummary` + 最近 N 条原文

Kernel 确定性路径 **不依赖** rollingSummary，仅依赖 `lastTopic` + 规则。

### D6：RAG 位置

RAG **不进入** Memory/Intent 必经路径。仅在 `execute/adapters/chatAgentAdapter.ts` 内，由 chatAgent Tools 按需调用（与现网一致）。

### D7：环境变量

```ts
AI_TOPIC_TTL_MINUTES: default 45
AI_CONTEXT_PARSE_LLM: default 'false'  // 轻量槽位 LLM 开关
```

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 目录迁移期间双路径维护 | `kernelBridge` 适配器委托旧 Executor；分阶段 tasks |
| rollingSummary LLM 成本 | 异步、批量、可关；Kernel 路径不依赖 |
| lastTopic 推断错误 | 写时更新（查账/分析成功后写）；单测覆盖午餐明细 |
| 过度澄清 | 最多一问；优先规则继承 |
| context_json 膨胀 | rollingSummary 限长（如 2KB），超限截断最旧段落 |

## Migration Plan

**Phase P1（止血 + Memory 骨架）**

1. 新增 `pipeline/types.ts`、`memory/*`、`persist/topicTracker.ts`
2. 扩展 `ConversationState` / `parseContextJson` 支持 `lastTopic`
3. `env.ts` 增加 `AI_TOPIC_TTL_MINUTES`
4. `spendingDetailDetector` + `spendingDetailExecutor`
5. `chatTurn` 开头调用 `resolveMemory`，Intent 消费 ResolvedContext
6. 单测：午餐明细、过期指代、quick_ask 不继承

**Phase P2（Pipeline 编排 + 摘要）**

1. `pipeline/index.ts` 完整六阶段编排
2. `execute/registry.ts` + `kernelBridge`
3. `summaryRollup.ts` 异步滚动
4. `chatTurn` 薄委托；更新 `ARCHITECTURE.md`

**Phase P3（可插拔增强，可选）**

1. `contextParseAdapter` 轻量 LLM
2. Memory 合并 DB 查询优化
3. 进程内 session 短缓存（多实例仍以 DB 为准）

**Rollback：** `AI_USE_KERNEL=false` 仍走 chatAgent；`pipeline` 可通过 feature flag `AI_USE_PIPELINE=false` 回退 `kernel/chatTurn` 旧实现（P1 保留旧函数 re-export）。

## Open Questions

- `AI_CONTEXT_PARSE_LLM` 是否在 P1 即实现，还是 P3 再做？**建议 P3，P1 纯规则。**
- rollingSummary 用规则拼接还是 LLM？**建议 P2 先用规则拼接（用户/助手首句摘要），P3 可选 LLM 润色。**
