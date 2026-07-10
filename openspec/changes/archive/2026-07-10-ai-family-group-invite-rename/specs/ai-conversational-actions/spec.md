## ADDED Requirements

### Requirement: 写操作必填字段与手动表单对齐

AI 写 Tools 与 Kernel 写 Executor 的必填字段 SHALL 与对应手动页面/API 校验一致。字段缺失时 MUST 返回 `missing` 数组并走 slot_fill，MUST NOT 使用静默默认值写库（除非手动 API 文档明确允许的可选字段且非 AI 路径）。

对齐表（至少包含）：

| 操作 | 必填字段 |
|------|----------|
| 创建家庭（AI） | `name` |
| 创建类目 | `name`, `type` |
| 加入家庭 | `inviteCode` |
| 记账 | `amount`, `category`（或等价槽位） |

#### Scenario: 创建家庭缺名称

- **WHEN** 用户说「帮我建个家庭」且未提供名称
- **THEN** Tool SHALL 返回 `missing: ['name']` 且 `success: false`
- **AND** MUST NOT 以「我的家庭」等默认值写库

#### Scenario: 创建类目缺类型

- **WHEN** 用户说「加个类目叫宠物」但未说明支出/收入
- **THEN** Tool SHALL 返回 `missing` 含 `type`
- **AND** Agent SHALL 追问类型

### Requirement: 家庭创建 actionResults 契约

`family_created` 成功时 `actionResults[].data` SHALL 含 `inviteCode`（字符串）、`id`、`name`，供前端展示复制 UI。

#### Scenario: 邀请码字段存在

- **WHEN** `create_family` 成功写库
- **THEN** `actionResults` SHALL 含 `{ action: 'family_created', success: true, data: { inviteCode, id, name } }`

## MODIFIED Requirements

### Requirement: 对话写操作执行模式

系统 SHALL 为 Chat Agent 写 Tools 定义三种执行模式，并在 Prompt 中约束 Agent 行为：

1. **自动执行**：必填字段齐全时 Tool 直接写库（如记账、备份、明确金额的设预算）
2. **槽位填充**：必填字段缺失时 Tool MUST NOT 写库，SHALL 返回 `missing` 字段列表；Agent SHALL 在同 session 多轮追问直至齐全；必填字段 SHALL 与手动表单一致（见「写操作必填字段与手动表单对齐」）
3. **预览确认**：删改/移除类操作 MUST 先展示预览或定位结果；仅当用户明确确认（口头「确认」或 Tool 参数 `confirmed: true`）后 SHALL 执行

Agent MUST NOT 在写 Tool 未返回 `success: true` 时向用户声称操作已完成。

#### Scenario: 槽位填充建类目

- **WHEN** 用户说「帮我增加一个类目」且未提供名称
- **THEN** Agent SHALL 追问类目名称与类型
- **AND** MUST NOT 调用写库直至 `name` 等必填字段齐全

#### Scenario: 槽位填充建家庭

- **WHEN** 用户说「建个家庭群」且未提供名称
- **THEN** Agent SHALL 追问家庭名称
- **AND** MUST NOT 以默认名称写库

#### Scenario: 确认后删除账单

- **WHEN** 用户要求删除某笔账单
- **THEN** Agent SHALL 先定位并展示预览（金额、类目、日期）
- **AND** 仅在用户确认后 SHALL 调用删除 Tool 且 `confirmed` 为 true

#### Scenario: 禁止幻觉完成

- **WHEN** 写 Tool 返回 `success: false`
- **THEN** Agent 回复 SHALL NOT 包含「已记录」「已创建」「已删除」等完成态表述
