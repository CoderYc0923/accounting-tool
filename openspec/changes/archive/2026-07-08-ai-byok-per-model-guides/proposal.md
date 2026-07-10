## Why

AI 模型设置页目前仅支持 DeepSeek BYOK，接入教程硬编码在 `AiSettingsView.vue` 的 `guideSteps` 数组中。后续拓展 OpenAI、通义等 BYOK 模型时，每增加一个提供商都需复制粘贴 UI 与教程逻辑，难以维护。需要将「提供商元数据 + 独立教程」抽象为可扩展结构，使新增模型只需注册配置即可。

## What Changes

- 新增 **BYOK 提供商注册表**（provider id、显示名、模型 ID、教程步骤摘要、完整文档路径）
- 抽取可复用 **`ByokProviderCard`** 组件：每个 BYOK 提供商一块卡片，含 Key 输入/保存/清除及**独立的「接入教程」弹窗**
- 重构 **`AiSettingsView.vue`**：按注册表渲染多个 BYOK 区块，移除硬编码 `guideSteps`
- 后端 **`GET /api/ai/credentials/status`** 扩展为按 provider 返回配置状态与 `guideUrl`（替代单一 `guideUrl` 字段，**BREAKING** 对前端 consumers）
- 更新 **`docs/guides/`** 目录约定：每个 BYOK 提供商一份独立 markdown（现有 DeepSeek 文档保留并作为首个条目）
- 更新 **`ai-model-byok`** 规格：从「单一 DeepSeek 教程」改为「每个 BYOK 提供商独立教程」

## Capabilities

### New Capabilities

（无 — 扩展既有 BYOK 能力，不引入新业务域）

### Modified Capabilities

- `ai-model-byok`：接入教程要求改为按提供商独立展示；凭证状态 API 返回结构扩展；AiSettingsView 为教程入口（替代规格中 ProfileView 表述）

## Impact

- **frontend/**
  - `frontend/src/config/byokProviders.ts`（新建）
  - `frontend/src/components/ByokProviderCard.vue`（新建）
  - `frontend/src/views/AiSettingsView.vue`（重构）
  - `frontend/src/api/index.ts`（credentials status 类型更新）
- **backend/**
  - `backend/src/config/byokProviders.ts`（新建）
  - `backend/src/routes/ai.ts`（status 响应结构、guideUrl 按 provider）
- **docs/guides/** — 文档组织约定说明（DeepSeek 已有）
- **database/** — 无 schema 变更（`user_llm_credentials.provider` 已支持多 provider）
