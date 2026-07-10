## MODIFIED Requirements

### Requirement: Chat Agent 类目与家庭写 Tools

Chat Agent SHALL 暴露：`create_category`、`update_category`、`create_family`、`join_family`。创建/加入类 Tool 在必填字段缺失时 MUST 返回 `missing` 供槽位填充，不得写库。`create_family` 的 `name` SHALL 为必填；`monthlyBudget` 保持可选。

#### Scenario: 多轮创建类目

- **WHEN** 用户先说「帮我加个类目」，下一轮补充「宠物医疗，支出，红色」
- **THEN** chatAgent SHALL 在同 session 合并上下文后调用 `create_category`
- **AND** 用户自定义类目 SHALL 创建成功

#### Scenario: 创建家庭

- **WHEN** 用户说「建个家庭群，叫张家」
- **THEN** chatAgent SHALL 调用 `create_family`
- **AND** 响应 SHALL 含邀请码供用户分享

#### Scenario: 创建家庭缺名称

- **WHEN** 用户说「帮我创建家庭」但未提供名称
- **THEN** `create_family` SHALL 返回 `missing: ['name']`
- **AND** Agent SHALL 追问家庭名称

#### Scenario: 加入家庭

- **WHEN** 用户提供有效邀请码要求加入
- **THEN** chatAgent SHALL 调用 `join_family`
- **AND** 用户 SHALL 成为该家庭成员
