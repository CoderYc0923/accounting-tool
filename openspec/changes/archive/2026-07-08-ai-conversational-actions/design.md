## Context

**现状**

- Chat Agent（`chatAgent.ts`）挂载 4 个只读 SQL Tool + 可选 3 个 RAG Tool
- 写 API 覆盖：transactions、categories、budgets、families、reports/backup、ai/budget-suggestions/apply
- 前端 AI 入口：`AiAssistantView`（多轮 Memory）、`AiQuickAsk`（单轮）、`BudgetView.apply`（唯一经 AI 触发的业务写）
- 已有 `parseAgent` 可解析自然语言，但未接入 chat Tool 链

**约束**

- 技术栈固定：Express + MySQL + LangChain Tool Calling + Vue 3 + Vant 4
- 现有 zod schema 与 `authMiddleware` 为写操作权威校验
- Memory 已持久化于 `ai_chat_sessions` / `ai_chat_messages`，支持多轮

## Goals / Non-Goals

**Goals:**

- 用户可通过 AI 对话完成记账、设预算、备份、建类目、建/加入家庭等手动操作
- 信息不全时 Agent 多轮追问（槽位填充），同 session Memory 合并上下文
- 删改类操作预览 + 确认后再执行
- 统一 `actionResults` 供前端 Toast / 卡片 / 缓存刷新
- 分四阶段交付，每阶段可独立验收

**Non-Goals:**

- AI 执行注册、登录、隐私锁、改密码
- 备份恢复（当前无 restore API）
- 语音/图片 OCR 记账
- 替换现有 CRUD 页面（页面保留，AI 为并行入口）
- 真正 token 级流式 Agent（本期仍整段模拟 SSE）

## Decisions

### 1. 单一 Chat Agent + 分阶段注册 Tools

**选择**：所有写能力作为 `DynamicStructuredTool` 注册到同一 `chatAgent`，按 Phase 逐步增加 Tool 数量。

**理由**：复用 Memory、Prompt、orchestrator；用户可在同一会话「记一笔 → 建类目 → 设预算」。

**备选**：按域拆分多个 Agent → 路由复杂，Memory 难共享。

### 2. 三种执行模式

| 模式 | 适用 | Tool 行为 | Prompt 规则 |
|------|------|-----------|-------------|
| **自动执行** | 记账、备份、信息齐全的设预算 | 校验通过即写库 | 成功后方可声称完成 |
| **槽位填充** | 建类目、建家庭、加入家庭 | 缺字段返回 `{ success: false, missing: ['name'] }` | 禁止写库，友好追问 |
| **预览确认** | 删/改账单、删类目、踢人 | 先 `preview` 或查定位；`confirmed: true` 才执行 | 必须展示预览并等用户确认 |

### 3. 共享 Service 层

从 `routes/transactions.ts`、`categories.ts`、`budgets.ts`、`families.ts`、`reports.ts` 提取：

- `transactionService.create/update/delete`
- `categoryService.create/update/delete`
- `budgetService.setTotal/setCategory/applySuggestions`
- `familyService.create/join/removeMember`
- `backupService.create`

Tool 内部调用 service，不重复 SQL。

### 4. 统一响应 `actionResults`

```ts
type ActionResult = {
  action: 'transaction_created' | 'budget_set' | 'backup_created' | 'category_created' | ...;
  success: boolean;
  preview?: Record<string, unknown>;  // 确认前
  data?: Record<string, unknown>;     // 成功后
  missing?: string[];                 // 槽位缺失
  error?: string;
};
```

`ChatResponse.actionResults: ActionResult[]` — 一轮可含多个 Tool 结果（如先查后删）。

`transactionCreated` 等 Phase 1 字段可保留为 `actionResults` 的便捷别名或 deprecated 兼容。

### 5. 前端分工

| 入口 | Phase 1–2 | Phase 3 | Phase 4 |
|------|-----------|---------|---------|
| `AiQuickAsk` | Toast + 缓存刷新 | 复杂槽位引导「请去 AI 助手继续」 | 不支持破坏性确认 |
| `AiAssistantView` | 全量 | 全量 + 多轮 | 确认按钮或「回复确认执行」 |

Phase 4 可选：`van-dialog` 当 `actionResults` 含 `preview` 且待确认时弹出。

### 6. Tool 目录（按 Phase）

**Phase 1**

- `create_transaction(text)` — parseAgent + insert

**Phase 2**

- `set_total_budget(amount, month?)`
- `set_category_budget(categoryName, amount, month?)`
- `apply_budget_suggestions(totalAmount?, categories?)`
- `create_backup()` — 无参，一键

**Phase 3**

- `create_category(name, type?, icon?, color?, parentName?)`
- `update_category(categoryName, updates)`
- `create_family(name?, monthlyBudget?)`
- `join_family(inviteCode)`

**Phase 4**

- `update_transaction(transactionId | searchHint, fields, confirmed?)`
- `delete_transaction(transactionId | searchHint, confirmed?)`
- `delete_category(categoryName, confirmed?)`
- `remove_family_member(familyId, memberNickname, confirmed?)`

### 7. 与 `ai-chat-auto-record-transaction` 的关系

Phase 1 任务与该变更 1:1 对应。实施 `ai-conversational-actions` 时 **不再单独 apply** 旧变更；完成后 archive 旧 change。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| Tool 过多导致 Agent 选错 | 分 Phase 上线；Prompt 按意图分类；maxIterations 保持 6–8 |
| 槽位填充跨轮丢失上下文 | 依赖现有 Memory；Tool 返回 `missing` 明确字段名 |
| 误删账单/类目 | Phase 4 强制 `confirmed`；前端可选 dialog |
| 类目名歧义（多个「餐饮」） | update/delete 先 list 再让用户选 |
| LLM 未调 Tool 幻觉完成 | Prompt 硬约束 + 集成测试 |
| 快捷问答不适合长多轮 | AiQuickAsk 仅 Phase 1–2；复杂流程引导至助手页 |

## Migration Plan

1. Phase 1 部署 → 验证记账
2. Phase 2 → 预算/备份
3. Phase 3 → 类目/家庭多轮
4. Phase 4 → 破坏性 + 确认 UI
5. 每 Phase 向后兼容，旧客户端忽略未知 `actionResults` 字段
6. 回滚：按 Phase 移除对应 Tool 注册即可

## Open Questions

- （已决）记账是否二次确认 → **否**，与极速记账一致
- （已决）family scope 账单 → 对话记账默认 `personal`
- （待定）Phase 4 前端用 dialog 还是纯文字「确认」→ 建议先文字，dialog 为增强
