## ADDED Requirements

### Requirement: BYOK DeepSeek 凭证管理

系统 SHALL 支持用户在 Profile 选择 `deepseek-chat` 并保存加密 API Key 至 `user_llm_credentials`。平台 SHALL 提供智谱 `glm-4-flash` 作为默认模型（服务端 Key）。API SHALL 仅返回 Key 掩码 hint，禁止返回明文。

#### Scenario: 保存 DeepSeek Key

- **WHEN** 用户 PUT `/api/ai/credentials/deepseek` 提交有效 Key
- **THEN** 系统 SHALL AES 加密存储并返回 `{ configured: true, hint: 'sk-***abc' }`

#### Scenario: 选择 DeepSeek 但未配置 Key

- **WHEN** 用户 `ai_model_primary=deepseek-chat` 且未配置 Key 并发起 AI 请求
- **THEN** 系统 SHALL 返回明确错误及教程链接

#### Scenario: 清除 DeepSeek Key

- **WHEN** 用户 DELETE `/api/ai/credentials/deepseek`
- **THEN** 系统 SHALL 删除加密记录且后续 DeepSeek 请求不可用

### Requirement: 模型选择持久化

用户 SHALL 可通过 Profile 更新 `ai_model_primary`（`glm-4-flash` 或 `deepseek-chat`），后续 AI 请求 SHALL 按该偏好路由模型。

#### Scenario: 切换为 DeepSeek

- **WHEN** 用户在 Profile 选择 DeepSeek 并保存
- **THEN** 后续 chat/parse/report 请求 SHALL 使用 DeepSeek ChatModel（需已配置 Key）

### Requirement: DeepSeek 接入教程

项目 SHALL 提供 `docs/guides/deepseek-byok-setup.md`，涵盖注册、创建 Key、App 配置、计费说明与 FAQ。ProfileView SHALL 提供教程链接。

#### Scenario: 用户查看教程

- **WHEN** 用户在 Profile 点击「DeepSeek 接入教程」
- **THEN** 可访问完整 BYOK 配置说明文档
