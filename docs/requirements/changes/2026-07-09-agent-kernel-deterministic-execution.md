# Agent Kernel 确定性对话执行

| 字段 | 值 |
|------|-----|
| **变更 ID** | `agent-kernel-deterministic-execution` |
| **归档日期** | 2026-07-09 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `ai-agent-kernel`、`ai-agent-platform`、`ai-chat-assistant`、`ai-conversational-actions` |

## 背景

AI 助手记账仍依赖 LLM 是否调用 Tool，导致「发工资 5000」等陈述句落库不稳定。用户要求全场景高稳定：查账只读自动执行，写操作经 Gate（缺字段追问、歧义 preview、确认后落库）。因此在 LLM 编排之外引入 Agent Kernel（Router → Executor → Gate → Composer）。

## 变更内容

- 新增 `backend/src/ai/kernel/` 对话内核，orchestrator 默认走 `chatTurn`
- RecordExecutor + QueryExecutor 确定性处理记账/查账，不依赖 LLM 调 Tool
- WriteActionGate 策略 B：高置信直接落库，default_leaf/medium/用户偏好 → preview
- Pending T4：45 分钟 TTL、取消、岔题提醒、新写操作不覆盖 pending
- P2：context_json 持久化、删改/预算/类目 Executor
- P3：LLM 多意图 Planner、Composer 可选润色、Profile「记账总是确认」

## 交付物

- Agent Kernel 全模块（Router/Executor/Gate/Session/Composer/Planner）
- DB migration：`ai_chat_sessions.context_json`、`users.ai_always_confirm_record`
- 前端 preview 确认/取消按钮
- 99 项单元测试通过
- ARCHITECTURE.md §7.7 与 OpenSpec 主 spec 同步

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | `ai/kernel/*` 新增；orchestrator、env、profile API |
| frontend/ | AiAssistantView preview 确认 UI |
| database/ | migration 003：context_json + ai_always_confirm_record |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-09-agent-kernel-deterministic-execution/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-09-agent-kernel-deterministic-execution/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-09-agent-kernel-deterministic-execution/tasks.md) |
