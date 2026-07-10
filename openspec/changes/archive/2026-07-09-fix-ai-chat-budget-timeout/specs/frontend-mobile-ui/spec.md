## ADDED Requirements

### Requirement: 自定义类目编辑与删除

`CategoriesView.vue` SHALL 对用户自定义类目（`is_system=0`）提供编辑与删除能力，调用已有 `PUT /api/categories/:id` 与 `DELETE /api/categories/:id`。系统预设类目 MUST NOT 展示删改操作。

编辑 SHALL 支持修改名称、图标、颜色。删除前 SHALL 经确认对话框（`vantConfirm` 或 `van-dialog`）。

自定义类目无论为一级分组（`parent_id=null`）或二级叶子类目，SHALL 均具备删改入口（如一级卡片操作按钮、二级 `van-swipe-cell` 左滑）。

#### Scenario: 编辑自定义类目

- **WHEN** 用户点击某自定义类目的「编辑」并修改名称后保存
- **THEN** 系统 SHALL 调用 PUT API 更新
- **AND** 列表 SHALL 刷新显示新名称

#### Scenario: 删除自定义二级类目

- **WHEN** 用户左滑自定义二级类目并确认删除
- **THEN** 系统 SHALL 调用 DELETE API
- **AND** 该类目 SHALL 从列表消失

#### Scenario: 删除自定义一级分组

- **WHEN** 用户删除无 `is_system` 标记的顶级自定义分组
- **THEN** 系统 SHALL 允许删除（若后端无关联交易约束）
- **AND** 系统类目分组 SHALL 不可删除

#### Scenario: 系统类目不可删改

- **WHEN** 用户查看系统预设类目
- **THEN** SHALL NOT 显示编辑或删除入口

#### Scenario: 新增类目可选父分组

- **WHEN** 用户新增自定义类目
- **THEN** 表单 SHALL 允许选择所属一级分组（parentId）
- **AND** 创建后 SHALL 显示在对应分组下
