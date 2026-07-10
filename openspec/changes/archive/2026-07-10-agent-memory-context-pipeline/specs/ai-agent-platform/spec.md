## MODIFIED Requirements

### Requirement: Agent Kernel 模块布局

系统 SHALL 在 `backend/src/ai/pipeline/` 实现 Memory、Intent、Execute、Output、Persist 阶段，在 `backend/src/ai/kernel/` 保留 Router、Executor、Gate、Session、Composer 作为 Execute 插件实现。`orchestrator.orchestrateChat` SHALL 调用 `pipeline.runChatTurn()`。原 `chatAgent` SHALL 作为 Execute 阶段 `chatAgentAdapter` 降级路径保留，MUST NOT 作为 Kernel 主路径默认编排器。

#### Scenario: orchestrator 路由 Pipeline

- **WHEN** 客户端调用 POST `/api/ai/chat` 且 Kernel 启用
- **THEN** orchestrator SHALL 调用 `pipeline.runChatTurn` 而非直接 `runChatAgent`

#### Scenario: general 降级仍走 chatAgent

- **WHEN** Intent 输出 `general` 低置信
- **THEN** Execute 阶段 SHALL 经 `chatAgentAdapter` 调用 `runChatAgent`
- **AND** chatAgent SHALL 接收 `ResolvedContext.recentMessages` 与 `rollingSummary`

## ADDED Requirements

### Requirement: Pipeline 模块布局

系统 SHALL 在 `backend/src/ai/pipeline/` 按阶段划分子目录：`memory/`、`intent/`、`execute/`、`prompts/`、`llm/`、`output/`、`persist/`。每阶段 SHALL 暴露 `index.ts` 单一入口。阶段间耦合 SHALL 仅限于 `pipeline/types.ts` 中定义的类型。

#### Scenario: 新增 Executor 无需改 Memory

- **WHEN** 开发者在 `execute/registry.ts` 注册新 intent handler
- **THEN** Memory 与 Intent 阶段源码 SHALL 无需修改即可路由至该 handler

### Requirement: 环境变量 TOPIC_TTL

系统 SHALL 在 `config/env.ts` 支持 `AI_TOPIC_TTL_MINUTES`，默认值为 **45**（与 `AI_PENDING_TTL_MINUTES` 一致），供 Memory 阶段 `topicExpiry` 使用。

#### Scenario: 默认 TOPIC_TTL

- **WHEN** 未设置 `AI_TOPIC_TTL_MINUTES`
- **THEN** Memory SHALL 使用 45 分钟作为主题过期时间
