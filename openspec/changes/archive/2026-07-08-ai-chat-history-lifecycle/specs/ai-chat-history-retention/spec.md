## ADDED Requirements

### Requirement: Agent Memory 滑动窗口

系统 SHALL 在向 LangChain Agent 注入对话历史时，仅使用每个会话最近 N 条消息（N 由 `AI_CHAT_MEMORY_WINDOW` 配置，默认 20）。完整消息 SHALL 仍持久化至 `ai_chat_messages`，不受窗口限制。

#### Scenario: 长会话 Agent 上下文截断

- **WHEN** 某会话已有 50 条消息且用户继续发送新消息
- **THEN** Agent 上下文 SHALL 仅包含最近 20 条消息（按 `created_at` 升序）
- **AND** 全部 51 条消息 SHALL 仍存于数据库

#### Scenario: 短会话不受影响

- **WHEN** 某会话仅有 5 条消息
- **THEN** Agent 上下文 SHALL 包含全部 5 条消息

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
