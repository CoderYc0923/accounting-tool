# Agent Kernel — 确定性意图识别与落库设计

> 日期：2026-07-09  
> 变更：`agent-kernel-deterministic-execution`  
> 状态：已批准（用户确认方案 1 + B + T4）

## 背景

AI 助手当前由 `chatAgent`（LangChain ToolCallingAgent）全权编排：是否调 `create_transaction`、是否查账均由 LLM 决定。Parse Pipeline 在 Tool 被调用后较稳定，但**对话层**存在：

- 记账陈述未强制短路（如「发工资 5000」依赖 LLM 调 Tool）
- 查账已有 SQL 兜底，记账无对称机制
- 多轮槽位、预览确认与 session 状态未统一建模

用户目标：**全场景高稳定（C）** + **混合门禁（D）**：只读自动执行；写操作缺字段追问、歧义 preview、确认后落库。

## 决策摘要

| 维度 | 决策 |
|------|------|
| 架构 | **方案 1：Agent Kernel**（Router → Executor → Gate → Composer） |
| 记账 Preview | **B 选择性 Preview**：高置信直接落库；歧义/`default_leaf` preview |
| Pending 超时 | **T4**：45min TTL + 显式取消 + 岔题提醒 + 新账先问 |
| LLM 角色 | Planner（复杂多意图）+ Composer（自然语言）；**不决定落库** |
| 迁移 | 三阶段 P1 Record+Query → P2 槽位/删改 → P3 Planner |

## 整体架构

```
backend/src/ai/
├── kernel/
│   ├── chatTurn.ts              # 单轮入口
│   ├── router/
│   │   ├── intentRouter.ts
│   │   ├── intentRegistry.ts
│   │   └── detectors/           # record, query, confirm, slotResume...
│   ├── executors/
│   │   ├── recordExecutor.ts
│   │   ├── queryExecutor.ts
│   │   ├── budgetExecutor.ts
│   │   ├── categoryExecutor.ts
│   │   ├── destructiveExecutor.ts
│   │   ├── confirmExecutor.ts
│   │   └── generalExecutor.ts   # 降级：原 chatAgent
│   ├── gates/
│   │   ├── writeActionGate.ts
│   │   └── readActionGate.ts
│   ├── session/
│   │   └── conversationState.ts
│   └── composer/
│       └── responseComposer.ts
├── parse/                       # 已有 Parse Pipeline
├── langchain/                   # Tools、LLM（Executor 内部调用）
└── orchestrator.ts              # → kernel.chatTurn()
```

### 请求生命周期

1. 加载 `ConversationState`（槽位、pending）
2. 若有 pending → 优先 `confirmDetector` / `rejectDetector`
3. `IntentRouter` → `RoutedIntent[]` + confidence
4. 每个 intent → `ReadActionGate`（自动）或 `WriteActionGate`（D 策略）
5. 对应 `Executor` 执行
6. `ResponseComposer` 生成 reply + actionResults
7. 持久化 state + messages

## WriteActionGate — 记账 Preview（策略 B）

| 条件 | Gate 决策 |
|------|-----------|
| `amount <= 0` | `slot_fill`，missing: `['amount']` |
| `matchSource === 'default_leaf'` | `preview` |
| Router confidence = `medium` | `preview` |
| 删改类写操作 | 始终 `preview` |
| 其余（`leaf_keyword` / 明确餐次等） | `executed`，直接 INSERT |

后期可选：用户 Profile「记账总是确认」→ 强制 preview。

## Pending 策略（T4）

```typescript
interface PendingAction {
  action: ActionType;
  preview: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;  // createdAt + aiPendingTtlMinutes（默认 45）
}
```

| 事件 | 行为 |
|------|------|
| 「确认/好的/对」且未过期 | ConfirmExecutor 落库，清 pending |
| 「确认」已过期 | 提示重新描述，清 pending |
| 「取消/不要了」 | 清 pending |
| 新记账句 + 已有 pending | 提醒先确认或取消，不自动覆盖 |
| 查账/闲聊 + 有 pending | 只读正常执行，回复末尾提醒 pending |
| TTL 到期 | 清 pending |
| 新 pending | 覆盖旧 pending（单 session 仅保留最新一笔） |

配置：`env.aiPendingTtlMinutes`，默认 `45`。

## Executor 契约

```typescript
interface ExecutionResult {
  success: boolean;
  action: ActionType;
  data?: Record<string, unknown>;
  missing?: string[];
  preview?: Record<string, unknown>;
  error?: string;
  gateDecision: 'executed' | 'slot_fill' | 'preview' | 'rejected';
}
```

### RecordExecutor

- 输入：用户原文
- 流程：`isRecordStatement`（扩展收入动词）→ `runParseAgent` → WriteActionGate → INSERT 或 preview/slot
- **不依赖** LLM 是否调 Tool

### QueryExecutor

- 复用 `spendingQueryIntent` + SQL Tools + `enforceSpendingQueryReply` 逻辑
- ReadActionGate：自动执行

## ConversationState

存储于 `ai_chat_sessions.context_json`（新增 JSON 字段）：

```typescript
interface ConversationState {
  slotFill?: {
    intent: IntentKind;
    collected: Record<string, unknown>;
    missing: string[];
  };
  pending?: PendingAction;
}
```

## IntentRouter 分层

1. **Layer 1 Detectors**（可注册）：record、spendingQuery、confirm、reject、slotResume
2. **Layer 2 置信度**：high → Executor；medium → 写 preview / 读自动；low → LLM Planner 拆句
3. **Layer 3 Planner**（P3）：仅 multi-intent / low confidence

## 迁移计划

| 阶段 | 交付 |
|------|------|
| **P1** | kernel.chatTurn、RecordExecutor、QueryExecutor、WriteActionGate、orchestrator 接入；扩展 messageIntent 收入动词 |
| **P2** | ConversationState、ConfirmExecutor、Destructive/Budget/Category Executor、DB migration context_json |
| **P3** | LLM Planner、ResponseComposer 统一、前端 pending 确认 UI、ARCHITECTURE.md 更新 |

## 测试

- Detector：ARCHITECTURE §7.5 场景矩阵 I/P/Q
- Gate：missing / preview / confirm / expired
- RecordExecutor E2E：「昨天发工资 5000」直接落库；「吃饭 35」→ preview
- Pending：TTL 过期、岔题提醒、新账冲突

## 与现有模块关系

| 现有 | Kernel 中角色 |
|------|---------------|
| `parse/*` | RecordExecutor 内部 |
| `messageIntent` | recordDetector 扩展 |
| `spendingQueryIntent` | queryDetector |
| `chatAgent` | GeneralExecutor 降级路径（P1 保留） |
| `createTransaction` Tool | RecordExecutor 复用 service 层 |

## 非目标（本期）

- LangGraph 全状态机替换
- 记账 pending 队列（多笔待确认）
- 用户级「总是确认」Profile（P3 可选）
