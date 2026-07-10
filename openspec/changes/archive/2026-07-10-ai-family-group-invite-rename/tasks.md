## 1. 后端：家庭改名 API

- [x] 1.1 在 `backend/src/schemas/families.ts` 增加 `updateFamilyBodySchema`（name 必填 1–100）
- [x] 1.2 在 `backend/src/services/familyService.ts` 增加 `updateFamilyName(userId, familyId, name)`，校验 admin
- [x] 1.3 在 `backend/src/routes/families.ts` 增加 `PATCH /:id`，调用 service 并返回更新后家庭
- [x] 1.4 在 `frontend/src/api/index.ts` 的 `familyApi` 增加 `update(id, { name })`

## 2. 后端：create_family 槽位填充

- [x] 2.1 修改 `backend/src/ai/langchain/tools/createFamily.ts`：缺 `name` 返回 `missing: ['name']`，禁止默认写库
- [x] 2.2 更新 Tool description：`name` 必填
- [x] 2.3 更新 `backend/src/ai/langchain/prompts/chat.ts`：创建家庭/类目缺字段须追问；成功后回复含邀请码
- [x] 2.4 审查 `create_category` / `join_family` 与手动表单字段一致（补测试或注释对齐表）

## 3. 前端：邀请码复制弹窗

- [x] 3.1 创建 `frontend/src/components/InviteCodeDialog.vue`（展示邀请码 + 复制按钮）
- [x] 3.2 创建 `frontend/src/composables/useInviteCodeDialog.ts` 或扩展现有 composable 提供 `showInviteCodeDialog(code, familyName?)`
- [x] 3.3 修改 `useActionResultsFeedback.ts`：`family_created` 成功时唤起弹窗，Toast 改为简短「家庭已创建」
- [x] 3.4 确认 `AiAssistantView.vue` SSE `done` 与 `AiQuickAsk.vue` 均经 `handleActionResults` 触发弹窗

## 4. 前端：家庭页改名

- [x] 4.1 修改 `FamilyView.vue`：管理员显示编辑入口（`van-dialog` + `van-field`）
- [x] 4.2 保存后刷新 `families` 列表与 `selectedFamily` 名称
- [x] 4.3 非管理员隐藏编辑入口

## 5. 测试与验证

- [x] 5.1 后端：`createFamily` Tool 缺 name 返回 missing（单元或集成测试）
- [x] 5.2 手动验证：AI 助手「建个家庭」→ 追问名称 → 创建成功 → 弹窗可复制邀请码
- [x] 5.3 手动验证：AiQuickAsk 创建家庭同样弹窗
- [x] 5.4 手动验证：家庭页管理员改名成功、成员无编辑入口
- [x] 5.5 `npm test`（backend）通过
