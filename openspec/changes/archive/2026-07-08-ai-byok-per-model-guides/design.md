## Context

当前 BYOK 仅实现 DeepSeek：

- 前端 `AiSettingsView.vue` 内联 `guideSteps` + 单一 `van-dialog`
- 后端 `GET /api/ai/credentials/status` 返回扁平 `deepseek` 对象与单一 `guideUrl`
- 完整文档 `docs/guides/deepseek-byok-setup.md` 已存在
- 智谱 `glm-4-flash` 为平台 Key，非 BYOK，不在本变更范围

用户诉求：每个 BYOK 提供商有**独立接入教程**，方便后续加新模型。

## Goals / Non-Goals

**Goals:**

- 注册表驱动 UI，新增 BYOK 提供商 = 配置 + 文档 +（如需）credential 路由
- 每个提供商卡片自带「接入教程」弹窗（步骤摘要 + 完整文档路径提示）
- 后端 status API 按 provider 返回状态与 guideUrl
- 保持现有 DeepSeek PUT/DELETE 路由行为不变

**Non-Goals:**

- 本变更不新增第二个 BYOK 提供商实现（仅架构就绪 + DeepSeek 迁移）
- 不实现 markdown 在线渲染或外链浏览器打开（仍弹窗展示步骤摘要）
- 不改动 Key 加密存储逻辑
- 不改动 modelFactory 路由逻辑

## Decisions

### 1. 提供商注册表（前后端各一份，字段对齐）

**选择**：新建配置模块，provider 为 key：

```typescript
// backend/src/config/byokProviders.ts
export const BYOK_PROVIDERS = {
  deepseek: {
    id: 'deepseek',
    displayName: 'DeepSeek',
    modelId: 'deepseek-chat',
    guideDocPath: 'docs/guides/deepseek-byok-setup.md',
    guideSteps: [ /* 与弹窗一致的摘要步骤 */ ],
  },
} as const;
```

```typescript
// frontend/src/config/byokProviders.ts
// 同 id / displayName / guideSteps / guideDocPath；credential 端点映射
export const BYOK_PROVIDER_UI = [
  {
    ...deepseekMeta,
    saveEndpoint: 'PUT /api/ai/credentials/deepseek',
    clearEndpoint: 'DELETE /api/ai/credentials/deepseek',
  },
];
```

**理由**：步骤摘要放配置中便于弹窗与文档标题一致；完整 FAQ 仍在 markdown。前后端分离配置避免 bundling 后端代码，字段通过 API `guideUrl` + 前端本地 `guideSteps` 对齐（或 status API 一并返回 `guideSteps` 减少重复）。

**替代**：仅前端配置 — 后端错误消息的 guideUrl 无法自动扩展 → 采用后端也有 registry。

**API 扩展**：`GET /credentials/status` 响应：

```json
{
  "primaryModel": "glm-4-flash",
  "providers": {
    "deepseek": {
      "configured": true,
      "keyHint": "sk-***abc",
      "updatedAt": "...",
      "guideUrl": "/docs/guides/deepseek-byok-setup.md",
      "guideSteps": ["1. ...", "2. ..."]
    }
  }
}
```

移除顶层 `guideUrl` 与嵌套 `deepseek` 扁平字段（**BREAKING**，仅 `AiSettingsView` 消费，同步改 frontend）。

### 2. 可复用 ByokProviderCard 组件

**选择**：`frontend/src/components/ByokProviderCard.vue`

Props：`providerId`, `displayName`, `guideSteps`, `guideDocPath`, `keyHint`, `configured`, `loading`

Emits：`save(key)`, `clear()`

内部：`van-field` + 保存/清除按钮 + `van-cell`「接入教程」→ `van-dialog`（title = `{displayName} 接入教程`）

**文件**：`ByokProviderCard.vue`

### 3. AiSettingsView 重构

**选择**：

- 顶部「当前模型」卡片保留，文案由 `primaryModel` + registry 解析
- `v-for="p in byokProviders"` 渲染 `ByokProviderCard`
- 删除本地 `guideSteps`、`showGuideDialog`

**文件**：`AiSettingsView.vue`

### 4. 文档约定

**选择**：`docs/guides/<provider>-byok-setup.md` 命名规范；DeepSeek 文件不改路径。README 或 STYLES 不强制，在 `docs/guides/README.md` 加一行索引（可选）。

新增提供商 checklist：registry → markdown → credential routes → modelFactory。

### 5. 错误响应 guideUrl

modelFactory / orchestrator 在 DeepSeek Key 缺失时引用的教程链接改为从 `byokProviders.deepseek.guideDocPath` 读取，保持与 status 一致。

**文件**：`backend/src/ai/langchain/models/modelFactory.ts`（若硬编码 URL）

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 前后端 guideSteps 重复 | status API 返回 steps，前端优先用 API 数据 |
| status API breaking change | 同步更新 `frontend/src/api/index.ts` 类型与唯一调用方 |
| 弹窗步骤与 markdown 不同步 | 步骤摘要短句，详细内容以 markdown 为准并在弹窗底部链接 |

## Migration Plan

1. 后端新增 registry + 扩展 status API
2. 前端新增组件 + 重构 AiSettingsView + 更新 API 类型
3. 验证 DeepSeek 保存/清除/教程弹窗与变更前一致
4. 无数据库迁移

## Open Questions

- 无阻塞项；第二个 BYOK 提供商可在后续 change 按 registry 模板添加。
