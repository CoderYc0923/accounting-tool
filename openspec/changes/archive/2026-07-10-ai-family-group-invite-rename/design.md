## Context

当前家庭群组能力：

- **手动页** `FamilyView.vue`：创建时名称必填；邀请码在 cell 上可复制；**无改名**
- **AI Tool** `create_family`：`name` 可选，缺省写「我的家庭」；成功返回 `inviteCode` 于 `actionResults`
- **前端反馈** `useActionResultsFeedback`：`family_created` 仅 Toast 显示邀请码，无法点击复制
- **类目** `create_category` 已有 `missing` 槽位填充；Kernel `categoryExecutor` 也有 slot_fill

用户希望 AI 写操作与手动表单字段一致，且创建家庭后邀请码易于分享。

## Goals / Non-Goals

**Goals:**

- AI 创建家庭缺名称时追问，不写默认名
- AI 助手 + 快捷问答创建成功后展示可复制邀请码（`van-dialog` 或等价组件）
- 家庭管理员可在家庭页修改名称（`PATCH /api/families/:id`）
- 统一写操作必填字段表（家庭 name、类目 name+type、加入家庭 inviteCode 等）

**Non-Goals:**

- 邀请码重新生成 / 过期机制
- AI 对话内直接修改家庭名称（可后续加 `update_family` Tool，本变更以页面改名为主）
- 非管理员改名、转让管理员

## Decisions

### 1. 邀请码复制 UI：`van-dialog` 专用弹窗

**选择：** 新增 `InviteCodeDialog.vue`，在 `family_created` 成功时由 `useActionResultsFeedback` 或统一 composable 唤起；弹窗内大号展示邀请码 +「复制」按钮（`navigator.clipboard`）。

**备选：** 仅在 AI 回复气泡内嵌可复制文本 — 流式输出时难解析，且快捷问答无气泡，故不采用为主方案。

**覆盖：** `AiAssistantView`（流式 done 事件）、`AiQuickAsk`（JSON 响应）均调用同一 `showInviteCodeDialog(code, familyName?)`。

### 2. `create_family` 必填 `name`

**选择：** Tool 层与 `familyService.createFamily` 对齐手动 API：`!name?.trim()` → `missing: ['name']`，不写库。移除 `name || '我的家庭'` 静默默认（手动 POST 仍允许省略以兼容旧客户端，但 AI Tool 强制追问）。

**Kernel：** 若未来加 `family_write` detector，复用同一 `missing` 契约；本变更可先仅改 Tool + Prompt。

### 3. 家庭改名 API

**选择：** `PATCH /api/families/:id` body `{ name: string }`；仅 `admin_id === req.userId` 可改；`name` 1–100 字符 trim 后非空。

**文件：** `backend/src/routes/families.ts`、`schemas/families.ts`、`services/familyService.ts`、`frontend/src/api/index.ts`。

### 4. 家庭页改名交互

**选择：** 管理员在 family 卡片标题旁显示编辑图标；点击 `van-dialog` + `van-field` 确认提交；与 `CategoriesView` 编辑模式一致。

### 5. 写操作必填字段对齐表

| 操作 | 手动必填 | AI Tool missing |
|------|----------|-----------------|
| 创建家庭 | name | `['name']` |
| 创建类目 | name, type | `['name','type']`（已有） |
| 加入家庭 | inviteCode | `['inviteCode']`（已有） |
| 记账 | amount, category | Kernel slot_fill（已有） |

Prompt `chat.ts` 补充：创建家庭/类目缺字段时 MUST 追问，禁止猜测默认名称。

## Risks / Trade-offs

- **[Risk] Toast 与弹窗重复提示** → 家庭创建成功时弹窗为主，Toast 改为简短「家庭已创建」或省略邀请码文本
- **[Risk] 流式 SSE 多次触发 dialog** → `done` 事件去重，仅首个 `family_created` success 弹窗
- **[Risk] 旧会话 AI 仍调用无 name 的 create_family** → Prompt + Tool 双重约束；Tool 返回 missing 后 LLM 追问

## Migration Plan

1. 部署后端：PATCH API + create_family 校验（向后兼容，仅 AI 行为变严）
2. 部署前端：弹窗组件 + 家庭页改名
3. 无需 DB 迁移

## Open Questions

- 是否在 AI 助手回复文本中也渲染可点击邀请码（Markdown/自定义组件）作为弹窗补充？**建议 P2**：首版弹窗即可满足复制需求。
