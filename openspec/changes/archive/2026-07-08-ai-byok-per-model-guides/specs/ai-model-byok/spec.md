## MODIFIED Requirements

### Requirement: BYOK DeepSeek 凭证管理

系统 SHALL 支持用户为已注册的 BYOK 提供商（当前为 DeepSeek）保存加密 API Key 至 `user_llm_credentials`。平台 SHALL 提供智谱 `glm-4-flash` 作为默认模型（服务端 Key）。API SHALL 仅返回 Key 掩码 hint，禁止返回明文。

#### Scenario: 保存 DeepSeek Key

- **WHEN** 用户 PUT `/api/ai/credentials/deepseek` 提交有效 Key
- **THEN** 系统 SHALL AES 加密存储并返回 `{ configured: true, hint: 'sk-***abc' }`

#### Scenario: 选择 DeepSeek 但未配置 Key

- **WHEN** 用户 `ai_model_primary=deepseek-chat` 且未配置 Key 并发起 AI 请求
- **THEN** 系统 SHALL 返回明确错误及该提供商的教程链接

#### Scenario: 清除 DeepSeek Key

- **WHEN** 用户 DELETE `/api/ai/credentials/deepseek`
- **THEN** 系统 SHALL 删除加密记录且后续 DeepSeek 请求不可用

### Requirement: 模型选择持久化

用户 SHALL 可通过 AI 模型设置页更新 `ai_model_primary`（`glm-4-flash` 或 `deepseek-chat`），后续 AI 请求 SHALL 按该偏好路由模型。

#### Scenario: 切换为 DeepSeek

- **WHEN** 用户在 AI 模型设置页配置 DeepSeek Key 并保存
- **THEN** 后续 chat/parse/report 请求 SHALL 使用 DeepSeek ChatModel

### Requirement: 每个 BYOK 提供商独立接入教程

系统 SHALL 为每个已注册的 BYOK 提供商提供独立接入教程：

- 完整文档：`docs/guides/<provider>-byok-setup.md`（DeepSeek 为 `deepseek-byok-setup.md`）
- AI 模型设置页（`AiSettingsView`）每个 BYOK 卡片 SHALL 提供「接入教程」入口，弹窗展示该提供商的步骤摘要
- `GET /api/ai/credentials/status` SHALL 按 provider 返回 `guideUrl` 与 `guideSteps`（或等效结构），便于前端与错误提示共用

#### Scenario: 用户查看 DeepSeek 教程

- **WHEN** 用户在 AI 模型设置页 DeepSeek 卡片点击「接入教程」
- **THEN** 弹窗 SHALL 展示 DeepSeek 专属步骤摘要（注册、创建 Key、App 配置、计费、清除 Key）
- **AND** 弹窗 SHALL 提示完整文档路径 `docs/guides/deepseek-byok-setup.md`

#### Scenario: 扩展新 BYOK 提供商

- **WHEN** 实现者新增 BYOK 提供商（如未来 `openai`）
- **THEN** SHALL 在提供商注册表中添加条目、新增对应 `docs/guides/<provider>-byok-setup.md`，并在 AI 模型设置页渲染独立卡片与教程弹窗
- **AND** 无需复制整页 `AiSettingsView` 教程逻辑

#### Scenario: 凭证状态按提供商返回

- **WHEN** 前端请求 `GET /api/ai/credentials/status`
- **THEN** 响应 SHALL 包含 `providers` 对象，key 为 provider id（如 `deepseek`），每项含 `configured`、`keyHint`、`guideUrl`、`guideSteps`

## REMOVED Requirements

### Requirement: DeepSeek 接入教程

**Reason**: 合并扩展为「每个 BYOK 提供商独立接入教程」，DeepSeek 作为首个提供商保留同等体验。

**Migration**: 教程入口由 ProfileView 迁至 AiSettingsView 各 BYOK 卡片；文档路径 `docs/guides/deepseek-byok-setup.md` 不变。
