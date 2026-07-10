# family-group-management

## Purpose

家庭群组管理：名称修改 API、管理员权限与家庭页编辑 UI。

## Requirements

### Requirement: 家庭名称修改

系统 SHALL 提供 `PATCH /api/families/:id`，请求体含 `name`（1–100 字符，trim 后非空）。仅家庭管理员（`families.admin_id === 当前用户`）SHALL 可修改名称。成员与非管理员 MUST 收到 403。

#### Scenario: 管理员改名成功

- **WHEN** 管理员 PATCH `/api/families/:id` 且 `name` 为「张家账本」
- **THEN** 响应 SHALL 返回更新后的家庭信息
- **AND** `families.name` SHALL 持久化新值

#### Scenario: 非管理员被拒绝

- **WHEN** 普通成员尝试 PATCH 家庭名称
- **THEN** 响应 SHALL 为 403
- **AND** 名称 MUST NOT 变更

### Requirement: 家庭页名称编辑

`FamilyView.vue` SHALL 允许管理员编辑当前选中家庭的名称。编辑入口 SHALL 使用 Vant 组件（如 `van-dialog` + `van-field`），保存时调用 `PATCH /api/families/:id`。

#### Scenario: 管理员编辑家庭名

- **WHEN** 管理员在家庭页点击编辑名称并提交新名称
- **THEN** 页面 SHALL 显示更新后的家庭名称
- **AND** 顶部家庭切换按钮文案 SHALL 同步更新

#### Scenario: 成员无编辑入口

- **WHEN** 当前用户为家庭成员且非管理员
- **THEN** 家庭页 SHALL NOT 展示名称编辑入口
