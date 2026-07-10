## ADDED Requirements

### Requirement: rollingSummary 与 Memory 窗口协同

当会话消息总数超过 `AI_CHAT_MEMORY_WINDOW` 时，系统 SHALL 在 `ai_chat_sessions.context_json` 维护 `rollingSummary` 与 `rollingSummaryUpTo`。向 Agent 注入上下文时 SHALL 使用 `rollingSummary`（若存在）加上最近 N 条原文消息。完整历史 SHALL 仍可通过分页 API 读取。

#### Scenario: 长会话 Agent 获得摘要加近期原文

- **WHEN** 某会话已有 50 条消息且走 chatAgent 降级路径
- **THEN** Agent 上下文 SHALL 包含 `rollingSummary` 与最近 20 条原文
- **AND** MUST NOT 将全部 50 条注入 Agent

#### Scenario: 摘要更新不阻塞回复

- **WHEN** 第 21 条及以后消息触发滚动摘要
- **THEN** 摘要更新 SHALL 异步执行
- **AND** 当前轮 reply SHALL 不等待摘要 LLM/拼接完成

## MODIFIED Requirements

### Requirement: Agent Memory 滑动窗口

系统 SHALL 在向 LangChain Agent 注入对话历史时，仅使用每个会话最近 N 条消息（N 由 `AI_CHAT_MEMORY_WINDOW` 配置，默认 20），并可叠加 `context_json.rollingSummary` 作为更早上下文。完整消息 SHALL 仍持久化至 `ai_chat_messages`，不受窗口限制。Pipeline Memory 阶段 SHALL 使用相同 N 加载 `recentMessages`。

#### Scenario: 长会话 Agent 上下文截断

- **WHEN** 某会话已有 50 条消息且用户继续发送新消息
- **THEN** Agent 上下文 SHALL 仅包含最近 20 条消息（按 `created_at` 升序）及可选 `rollingSummary`
- **AND** 全部 51 条消息 SHALL 仍存于数据库

#### Scenario: 短会话不受影响

- **WHEN** 某会话仅有 5 条消息
- **THEN** Agent 上下文 SHALL 包含全部 5 条消息
- **AND** `rollingSummary` SHALL 不存在或为空
