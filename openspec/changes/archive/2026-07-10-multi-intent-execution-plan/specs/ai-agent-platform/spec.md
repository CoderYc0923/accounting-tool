## MODIFIED Requirements

### Requirement: Pipeline 对话主路径

系统 SHALL 在 `backend/src/ai/pipeline/` 实现可插拔对话 Pipeline，经 `runChatTurn()` 编排以下阶段：Memory → **Plan**（`buildExecutionPlan`）→ Intent/Execute（`executePlan` 或单步）→ Output → Persist。`orchestrator.orchestrateChat` SHALL 调用 Pipeline 入口（Kernel 启用时）。多段消息 MUST 经 ExecutionPlan 执行，MUST NOT 仅在 `general+low` 时拆句。

#### Scenario: 单轮 chat 经 Pipeline

- **WHEN** 用户 POST `/api/ai/chat` 且 Kernel 启用
- **THEN** 请求 SHALL 经 `pipeline.runChatTurn()` 处理
- **AND** 返回契约 SHALL 与现有 `{ reply, actionResults, sessionId, ... }` 兼容

#### Scenario: 多笔记账不经 general 降级

- **WHEN** 用户一句含两笔记账且 Pipeline 启用
- **THEN** 系统 SHALL 在 Plan 阶段拆句
- **AND** MUST NOT 要求先落入 chatAgent general 路径
