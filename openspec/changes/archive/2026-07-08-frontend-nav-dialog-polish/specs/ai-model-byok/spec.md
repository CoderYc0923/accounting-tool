## MODIFIED Requirements

### Requirement: 模型选择持久化

用户 SHALL 可在独立二级页「AI 模型设置」（`/profile/ai-settings`）更新 `ai_model_primary`（`glm-4-flash` 或 `deepseek-chat`），后续 AI 请求 SHALL 按该偏好路由模型。个人中心 SHALL 仅提供入口，不再内联 Key 表单。

#### Scenario: 切换为 DeepSeek

- **WHEN** 用户在 AI 模型设置页保存有效 DeepSeek Key
- **THEN** 后续 chat/parse/report 请求 SHALL 使用 DeepSeek ChatModel

#### Scenario: 从个人中心进入

- **WHEN** 用户在个人中心点击「AI 模型设置」
- **THEN** 路由 SHALL 导航至 `/profile/ai-settings` 并展示返回按钮

## MODIFIED Requirements

### Requirement: DeepSeek 接入教程

项目 SHALL 提供 `docs/guides/deepseek-byok-setup.md` 作为完整文档 source of truth。前端 AI 模型设置页 SHALL 通过 `van-dialog` 展示教程摘要，MUST NOT 仅依赖打开仓库 `.md` 链接。

#### Scenario: 用户查看教程

- **WHEN** 用户在 AI 模型设置页点击「接入教程」
- **THEN** 系统 SHALL 弹出 `van-dialog` 展示配置步骤摘要

## ADDED Requirements

### Requirement: DeepSeek Key 输入框展示规则

未配置 DeepSeek Key 时，AI 模型设置页输入框 SHALL 保持空白；已配置时 SHALL 展示掩码 `keyHint` 标签，输入框仍为空待用户粘贴新 Key 更新。输入框 MUST 禁用误导性 autofill 展示。

#### Scenario: 未配置 Key 时空输入框

- **WHEN** 用户未保存过 DeepSeek Key 并打开 AI 模型设置页
- **THEN** 输入框 SHALL 为空且 placeholder 为「粘贴 DeepSeek API Key」类中性文案

#### Scenario: 已配置时显示 hint

- **WHEN** 用户已配置 Key（API 返回 keyHint）
- **THEN** 页面 SHALL 显示「当前：{{ keyHint }}」状态
- **AND** 输入框 SHALL 仍为空，供用户粘贴新 Key 覆盖
