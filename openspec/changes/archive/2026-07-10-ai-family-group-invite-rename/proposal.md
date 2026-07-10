## Why

用户通过 AI 助手或快捷对话创建家庭群组后，邀请码仅以 Toast 一闪而过，难以复制分享；家庭页也无法修改群组名称。同时 `create_family` Tool 在缺少名称时会静默使用「我的家庭」默认值，与手动创建页「名称必填」及类目创建的槽位追问体验不一致，导致 AI 写操作字段校验不统一。

## What Changes

- AI 创建家庭成功后，前端 SHALL 提供可复制的邀请码（弹窗或消息内一键复制），覆盖 **AI 助手 Tab** 与 **AiQuickAsk** 两条入口
- 家庭群组页支持管理员修改家庭名称（REST API + UI）
- `create_family` Tool 与 Kernel 路径：缺少 `name` 时 MUST 返回 `missing: ['name']` 并追问，不得默认写库
- 统一 AI 写操作必填字段规则：与对应手动表单/API 校验对齐（家庭名称、类目 name+type 等），缺失时走 slot_fill
- `actionResults` 扩展：`family_created.data` 明确含 `inviteCode`，前端据此展示复制 UI
- Prompt 更新：创建家庭须先收集名称；成功后回复须包含邀请码

## Capabilities

### New Capabilities

- `family-group-management`: 家庭名称修改 API、管理员权限、家庭页改名 UI

### Modified Capabilities

- `ai-conversational-actions`: 写操作 slot_fill 字段与手动表单对齐；`family_created` 邀请码展示契约
- `ai-agent-platform`: `create_family` 必填 name、新增 `update_family` Tool（可选，若 AI 也需支持改名）；Prompt 约束
- `ai-chat-assistant`: AI 对话成功创建家庭后的邀请码复制交互（助手页 + 快捷问答）
- `frontend-mobile-ui`: 家庭页名称编辑组件与 Vant 交互规范

## Impact

- **backend/**: `familyService.ts`、`routes/families.ts`、`schemas/families.ts`；`createFamily.ts` Tool；可选 `updateFamily.ts` Tool；`categoryExecutor` / 写 Tool 字段对齐审查
- **frontend/**: `useActionResultsFeedback.ts`、`AiAssistantView.vue`、`AiQuickAsk.vue`、`FamilyView.vue`；新增邀请码复制弹窗组件
- **database/**: 无表结构变更（`families.name` 已存在）
- **docs/**: 可选更新 ARCHITECTURE 或 actionResults 说明
