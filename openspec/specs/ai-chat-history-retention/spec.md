# ai-chat-history-retention

## Purpose

定义 AI 对话历史的 Memory 滑动窗口、保留期配置与过期会话自动清理策略。

## Requirements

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

### Requirement: rollingSummary 与 Memory 窗口协同

当会话消息总数超过 `AI_CHAT_MEMORY_WINDOW` 时，系统 SHALL 在 `ai_chat_sessions.context_json` 维护 `rollingSummary` 与 `rollingSummaryUpTo`。向 Agent 注入上下文时 SHALL 使用 `rollingSummary`（若存在）加上最近 N 条原文消息。完整历史 SHALL 仍可通过分页 API 读取。

#### Scenario: 长会话 Agent 获得摘要加近期原文

- **WHEN** 某会话已有 50 条消息且走 chatAgent 降级路径
- **THEN** Agent 上下文 SHALL 包含 `rollingSummary` 与最近 20 条原文
- **AND** MUST NOT 将全部 50 条注入 Agent

#### Scenario: 摘要更新不阻塞回复

- **WHEN** 第 21 条及以后消息触发滚动摘要
- **THEN** 摘要更新 SHALL 异步执行
- **AND** 当前轮 reply SHALL 不等待摘要拼接完成

### Requirement: 保留期配置

系统 SHALL 支持通过环境变量 `AI_CHAT_RETENTION_DAYS` 配置 AI 会话保留天数（默认 90）。当值为 `0` 时，自动清理 SHALL 禁用。

#### Scenario: 默认保留 90 天

- **WHEN** 未设置 `AI_CHAT_RETENTION_DAYS`
- **THEN** 系统 SHALL 使用 90 天作为保留期

#### Scenario: 禁用自动清理

- **WHEN** `AI_CHAT_RETENTION_DAYS=0`
- **THEN** 清理脚本 SHALL 不删除任何会话并正常退出

### Requirement: 过期会话自动清理

系统 SHALL 提供独立清理脚本，删除 `updated_at` 早于保留期 cutoff 的 `ai_chat_sessions` 记录；关联 `ai_chat_messages` SHALL 通过外键级联删除。

#### Scenario: 清理过期会话

- **WHEN** 清理脚本执行且保留期为 90 天
- **AND** 某会话 `updated_at` 为 100 天前
- **THEN** 该会话及其全部消息 SHALL 被删除

#### Scenario: 保留活跃会话

- **WHEN** 某会话 `updated_at` 在保留期内
- **THEN** 清理脚本 SHALL NOT 删除该会话

#### Scenario: 脚本输出统计

- **WHEN** 清理脚本完成执行
- **THEN** SHALL 记录删除的会话数量（结构化日志或 stdout）
