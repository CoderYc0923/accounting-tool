## Why

当前 Chat Agent 仅有只读 SQL/RAG Tools，用户说「已记录」「帮你建好了」时往往并未写入数据库；而账单、类目、预算、家庭、备份等写 API 均已存在，却只能在各 CRUD 页面手动操作。这与产品「AI 全自动智能记账」定位不符。用户期望在 AI 助手（含快捷问答）中通过自然语言完成记账、建类目、设预算、备份、建家庭等操作，并在信息不全时多轮追问补全。

本变更 **合并并 supersede** 已有规划 `ai-chat-auto-record-transaction`（Phase 1），作为统一的对话式写操作能力路线图。

## What Changes

分四个阶段为 Chat Agent 扩展写 Tools，统一三种执行模式：

1. **自动执行**（信息齐全）：记账、设预算、备份
2. **槽位填充**（多轮追问）：建类目、建家庭、加入家庭
3. **预览确认**（高风险）：删/改账单、删类目、移除家庭成员

具体能力：

- **Phase 1 — 记账**：`create_transaction` Tool，parseAgent + INSERT，API 返回 `transactionCreated`
- **Phase 2 — 预算与备份**：`set_total_budget`、`set_category_budget`、`apply_budget_suggestions`、`create_backup` Tools
- **Phase 3 — 类目与家庭**：`create_category`、`update_category`、`create_family`、`join_family` Tools（缺字段时多轮追问）
- **Phase 4 — 破坏性操作**：`update_transaction`、`delete_transaction`、`delete_category`、`remove_family_member` Tools（须 `confirmed: true` 或用户口头确认后再执行）

横切能力：

- 统一 API 响应字段 `actionResults[]`（类型、成功/失败、预览、缺失字段）
- 更新 chat Prompt：禁止 Tool 未成功时声称已完成；缺字段时追问；删改须确认
- 前端 `AiAssistantView` 全量反馈；`AiQuickAsk` 支持 Phase 1–2 简单操作
- 写 Tool 复用现有 route zod schema 与业务逻辑（抽 shared service）

**明确不做**：注册/登录、隐私锁、密码相关操作不由 AI 执行。

## Capabilities

### New Capabilities

- `ai-conversational-actions`：对话式写操作的执行模式（自动/槽位填充/确认）、`actionResults` 响应契约、Prompt 约束与安全边界

### Modified Capabilities

- `ai-agent-platform`：Chat Agent SHALL 暴露分阶段写 Tools 目录；写 Tool 复用既有 REST 业务逻辑与 userId 隔离
- `ai-chat-assistant`：对话 API 返回 `actionResults`；前端多轮追问与确认反馈；AiQuickAsk 与 AiAssistantView 分工

## Impact

- **backend/**：`backend/src/ai/langchain/tools/`（多个写 Tool）、`services/*Service.ts`（从 routes 提取共享写入）、`chatAgent.ts`、`prompts/chat.ts`、`orchestrator.ts`
- **frontend/**：`frontend/src/api/index.ts`、`AiAssistantView.vue`、`AiQuickAsk.vue`；Phase 4 可选确认卡片组件
- **database/**：无 schema 变更（复用现有表）
- **API**：`POST /api/ai/chat`、`POST /api/ai/chat/quick` 响应向后兼容扩展 `actionResults`
- **关系**：实施本变更后归档 `ai-chat-auto-record-transaction`（内容已吸收至 Phase 1）
