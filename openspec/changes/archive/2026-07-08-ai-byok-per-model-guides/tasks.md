## 1. 后端提供商注册表（backend/）

- [x] 1.1 新建 `backend/src/config/byokProviders.ts`：DeepSeek 条目（id、displayName、modelId、guideDocPath、guideSteps）
- [x] 1.2 重构 `backend/src/routes/ai.ts` 中 `GET /credentials/status`：返回 `providers.{id}` 含 configured/keyHint/updatedAt/guideUrl/guideSteps，移除顶层 `guideUrl` 与扁平 `deepseek` 对象
- [x] 1.3 检查 modelFactory 或错误响应中硬编码教程链接，改为从 registry 读取

## 2. 前端组件与配置（frontend/）

- [x] 2.1 新建 `frontend/src/components/ByokProviderCard.vue`：Key 输入、保存/清除、独立「接入教程」van-dialog
- [x] 2.2 新建 `frontend/src/config/byokProviders.ts`：DeepSeek UI 元数据（displayName、provider id，与 API 端点映射）
- [x] 2.3 更新 `frontend/src/api/index.ts`：`credentialsStatus` 响应类型适配 `providers` 结构

## 3. AI 模型设置页重构（frontend/）

- [x] 3.1 重构 `AiSettingsView.vue`：用 `ByokProviderCard` + registry 渲染 BYOK 区块，删除硬编码 `guideSteps` / 单一 dialog
- [x] 3.2 当前模型卡片：由 `primaryModel` + registry 解析显示名

## 4. 文档（docs/）

- [x] 4.1 新建 `docs/guides/README.md`：BYOK 文档命名约定 `<provider>-byok-setup.md` 与新增提供商 checklist
- [x] 4.2 确认 `docs/guides/deepseek-byok-setup.md` 路径与弹窗底部提示一致

## 5. 验收

- [x] 5.1 `npm run build`（backend + frontend）通过
- [x] 5.2 DeepSeek：保存 Key、清除 Key、教程弹窗步骤与变更前等价
- [x] 5.3 status API 返回 `providers.deepseek` 且含 guideSteps
