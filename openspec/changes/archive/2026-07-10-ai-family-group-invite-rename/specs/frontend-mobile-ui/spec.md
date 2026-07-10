## ADDED Requirements

### Requirement: FamilyView 家庭名称编辑

`FamilyView.vue` SHALL 为家庭管理员提供名称编辑能力，使用 Vant `van-dialog` 与 `van-field`，风格与 `CategoriesView` 等页面一致。邀请码复制按钮 SHALL 保持可用。

#### Scenario: 编辑对话框移动端可用

- **WHEN** 管理员打开家庭名称编辑
- **THEN** 对话框 SHALL 在 375px 视口下完整可见
- **AND** 主操作按钮触控区域 SHALL 不小于 44×44 CSS 像素
