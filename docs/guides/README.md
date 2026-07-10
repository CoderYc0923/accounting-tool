# BYOK 接入教程文档

每个 BYOK（Bring Your Own Key）提供商一份独立教程，命名约定：

```
docs/guides/<provider>-byok-setup.md
```

## 现有文档

| Provider | 文档 |
|----------|------|
| DeepSeek | [deepseek-byok-setup.md](./deepseek-byok-setup.md) |

## 新增 BYOK 提供商 Checklist

1. **后端** `backend/src/config/byokProviders.ts` — 添加 registry 条目（id、displayName、modelId、guideDocPath、guideSteps）
2. **文档** — 新建 `docs/guides/<provider>-byok-setup.md`
3. **凭证 API** — 添加 `PUT/DELETE /api/ai/credentials/<provider>` 路由
4. **模型工厂** — `backend/src/ai/langchain/models/modelFactory.ts` 接入 ChatModel
5. **前端 UI** — `frontend/src/config/byokProviders.ts` 添加 UI 配置；`AiSettingsView` 将自动渲染 `ByokProviderCard`

弹窗内步骤摘要应与 registry 中 `guideSteps` 一致；详细 FAQ 写在 markdown 文档中。
