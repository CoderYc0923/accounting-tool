## ADDED Requirements

### Requirement: BYOK 密钥加密存储

用户 DeepSeek API Key MUST 使用 AES-256-GCM 加密后存入 `user_llm_credentials.encrypted_key`。生产环境 `AI_KEY_ENCRYPTION_SECRET` 缺失或长度不足 32 字符时 SHALL 拒绝启动。

#### Scenario: API 不返回明文 Key

- **WHEN** 客户端 GET `/api/ai/credentials/status`
- **THEN** 响应 SHALL 仅含 `configured` 与 `hint` 掩码，不含完整 Key

### Requirement: AI 路由独立限流

`/api/ai/*` 路由 SHALL 有独立 rate limit，上限 SHALL 不超过 20 请求/分钟/用户（或等效 IP+user 组合策略）。

#### Scenario: AI 限流触发

- **WHEN** 用户在 1 分钟内发起超过限流阈值的 AI 请求
- **THEN** 系统 SHALL 返回 429

### Requirement: RAG 用户数据隔离

向量检索 MUST 强制 `userId` metadata 过滤；chatAgent 不得返回其他用户的交易或报告文档。

#### Scenario: 跨用户检索隔离

- **WHEN** 用户 A 执行 RAG 检索
- **THEN** 结果集 SHALL NOT 包含用户 B 的向量文档
