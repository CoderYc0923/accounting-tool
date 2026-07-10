## Why

AI 助手在多轮追问场景（如「本月消费分析」后问「其中午餐罗列明细」）会误判为记账并追问金额，因为 Kernel 主路径只看本轮文本、`context_json` 仅存 pending/slotFill，未结构化保存「上轮查账主题」。需在对话流水线最前端引入 **Memory / 上下文模块**，输出 `ResolvedContext` 供意图识别与执行器消费，并重构为可插拔 Pipeline，便于后续扩展。

## What Changes

- 新增 `backend/src/ai/pipeline/`：按阶段划分 Memory → Intent → Execute → Output → Persist，高内聚低耦合、可插拔注册
- 扩展 `context_json`：`lastTopic`（intent/period/category/updatedAt）、`rollingSummary`（超窗口消息的滚动摘要）
- 新增环境变量 `AI_TOPIC_TTL_MINUTES`（默认 **45**，与 `AI_PENDING_TTL_MINUTES` 一致）
- 摘要策略：消息数超过 `AI_CHAT_MEMORY_WINDOW`（默认 **20**）时，将更早消息异步滚入 `rollingSummary`，近期 20 条保持原文
- Memory 解析链：规则 → 近几条历史推断 →（可选）轻量 JSON LLM → 最多一次简短澄清
- 上下文过期：超 `TOPIC_TTL` 且含指代词 → 不静默继承，输出场景化澄清
- 新增 `spending_detail` 意图与 QueryDetailExecutor（SQL 明细罗列）
- 意图路由消费 `ResolvedContext`；`DETAIL_HINT` + 跟进追问优先于 `RECORD_HINT`
- `chatTurn` / `orchestrator` 改走 `pipeline.runChatTurn()`；`kernel/` 保留为 Execute 阶段插件（渐进迁移，非一次性删除）
- 单元测试覆盖：指代跟进、过期澄清、午餐明细场景、摘要滚动

## Capabilities

### New Capabilities

- `ai-memory-context-pipeline`：Memory 模块、ResolvedContext、lastTopic、TOPIC_TTL、滚动摘要、Pipeline 阶段契约与可插拔注册

### Modified Capabilities

- `ai-agent-kernel`：IntentRouter 接收 ResolvedContext；新增 spending_detail；chatTurn 委托 Pipeline
- `ai-agent-platform`：对话主路径为 Pipeline 六阶段；chatAgent 仅作 Execute 阶段 LLM 插件
- `ai-chat-assistant`：历史会话切回后追问须继承 lastTopic；澄清话术场景化；快捷入口不继承历史
- `ai-chat-history-retention`：补充 rollingSummary 与 Memory 窗口协同规则

## Impact

- **backend/**：新增 `ai/pipeline/*`；调整 `kernel/chatTurn.ts`、`kernel/router/*`、`kernel/executors/*`、`config/env.ts`；可选轻量 context LLM 解析
- **database/**：`context_json` 结构扩展（无新表；`rollingSummary` 存 JSON 字段内）
- **frontend/**：无 API 契约变更；行为改善（追问正确响应）
- **docs/**：`ARCHITECTURE.md`、新增 `docs/superpowers/specs/2026-07-10-agent-memory-context-pipeline-design.md`
