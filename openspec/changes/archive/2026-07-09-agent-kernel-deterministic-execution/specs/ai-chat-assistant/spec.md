## ADDED Requirements

### Requirement: Agent Kernel 对话处理

`POST /api/ai/chat` 在 Agent Kernel 启用时 SHALL 经 `kernel.chatTurn` 处理用户消息。Kernel SHALL 保证高置信记账与查账意图由确定性 Executor 执行，LLM 不得单独决定是否落库或查账金额。

#### Scenario: 记账陈述稳定落库

- **WHEN** 用户发送含金额与记账/收入语义的陈述（如「奶茶 18」「发工资 5000」）
- **THEN** 系统 SHALL 在单次请求内完成落库或返回 preview/slot_fill
- **AND** MUST NOT 仅返回「已记录」文字而未写库

#### Scenario: 查账与记账意图不混淆

- **WHEN** 用户发送「昨天晚上花了 50 吃饭」
- **THEN** 系统 SHALL 识别为 record 而非 spending_query
- **AND** MUST NOT 用查账 SQL 覆盖记账回复

### Requirement: ConversationState 会话上下文

系统 SHALL 在 session 级维护 ConversationState（槽位 slotFill、pending preview）。P2 SHALL 持久化至 `ai_chat_sessions.context_json`；P1 MAY 使用等价存储机制。

#### Scenario: 跨轮槽位填充

- **WHEN** 用户先说「帮我加个类目」下一条补充「宠物医疗」
- **THEN** Kernel SHALL 合并 slotFill 上下文
- **AND** 字段齐全后执行或继续 Gate

#### Scenario: pending 随 session 保留

- **WHEN** 记账返回 preview 且用户下一条发送「确认」
- **THEN** Kernel SHALL 在同一 session 内完成 confirm 落库
