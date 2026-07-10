# AI Memory Context Pipeline

| 字段 | 值 |
|------|-----|
| **变更 ID** | `agent-memory-context-pipeline` |
| **归档日期** | 2026-07-10 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `ai-memory-context-pipeline`、`ai-agent-kernel`、`ai-agent-platform`、`ai-chat-assistant`、`ai-chat-history-retention` |

## 背景

AI 助手在多轮追问场景（如「本月消费分析」后问「其中午餐罗列明细」）会误判为记账并追问金额。原因是 Kernel 主路径只看本轮文本、`context_json` 仅存 pending/slotFill，未结构化保存「上轮查账主题」。需在对话流水线最前端引入 Memory / 上下文模块，输出 `ResolvedContext` 供意图识别与执行器消费。

## 变更内容

- 新增 `backend/src/ai/pipeline/`：Memory → Intent → Execute → Output → Persist 六阶段可插拔编排
- 扩展 `context_json`：`lastTopic`、`rollingSummary`、`rollingSummaryUpTo`
- 新增 `AI_TOPIC_TTL_MINUTES`（默认 45）、`AI_USE_PIPELINE`（默认 true）、`AI_CONTEXT_PARSE_LLM`（默认 false）
- 新增 `spending_detail` 意图与 QueryDetailExecutor（SQL 明细罗列）
- IntentRouter 消费 `ResolvedContext`；明细跟进优先于记账
- 超 `AI_CHAT_MEMORY_WINDOW`（20 条）异步滚入 `rollingSummary`
- `orchestrator` / `chatTurn` 改走 `pipeline.runChatTurn()`；`kernel/` 保留为 Execute 插件

## 交付物

- `backend/src/ai/pipeline/` 全模块（memory、intent、execute、output、persist）
- `verifyMemoryPipeline.ts` 端到端验证脚本
- 单元测试：`contextResolver.test.ts`、`spendingDetailDetector.test.ts`（118 tests pass）
- `ARCHITECTURE.md` §3.3、§8.1.1 Pipeline 数据流与目录说明
- `docs/superpowers/specs/2026-07-10-agent-memory-context-pipeline-design.md`

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | pipeline 新增；kernel/orchestrator/env 调整；legacyChatTurn 回退路径 |
| frontend/ | 无 API 契约变更；追问行为改善 |
| database/ | `context_json` 结构扩展（无新表） |
| docs/ | ARCHITECTURE.md、设计详案、OpenSpec 主 spec 同步 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-10-agent-memory-context-pipeline/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-10-agent-memory-context-pipeline/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-10-agent-memory-context-pipeline/tasks.md) |
