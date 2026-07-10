# AI 家庭群组邀请码与改名

| 字段 | 值 |
|------|-----|
| **变更 ID** | `ai-family-group-invite-rename` |
| **归档日期** | 2026-07-10 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `family-group-management`、`ai-conversational-actions`、`ai-agent-platform`、`ai-chat-assistant`、`frontend-mobile-ui` |

## 背景

用户通过 AI 创建家庭后邀请码仅在 Toast 中一闪而过，难以复制分享；家庭页无法修改群组名称。`create_family` Tool 在缺名称时会静默使用「我的家庭」，与手动创建及类目 slot_fill 体验不一致。

## 变更内容

- AI 创建家庭成功后展示可复制邀请码弹窗（AI 助手 + AiQuickAsk）
- `PATCH /api/families/:id` 支持管理员修改家庭名称
- `create_family` 缺 `name` 返回 `missing`，追问名称，禁止默认写库
- 统一 AI 写操作必填字段与手动表单对齐
- Prompt 更新：创建家庭须收集名称，成功后告知邀请码

## 交付物

- `InviteCodeDialog.vue`、`useInviteCodeDialog.ts`
- `familyService.updateFamilyName`、`PATCH /families/:id`
- `createFamily.ts` 槽位校验 + `createFamily.test.ts`
- `FamilyView.vue` 管理员改名 UI

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | families API、create_family Tool、chat prompt |
| frontend/ | 邀请码弹窗、FamilyView 改名、actionResults 反馈 |
| database/ | 无结构变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-10-ai-family-group-invite-rename/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-10-ai-family-group-invite-rename/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-10-ai-family-group-invite-rename/tasks.md) |
