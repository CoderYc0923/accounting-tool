## MODIFIED Requirements

### Requirement: 表单与反馈组件统一

已迁移页面 SHALL 使用 Vant 表单与反馈组件替代原生 `<input>`、`<button>` 及 inline 错误展示：

- 文本输入：`van-field`
- 主操作按钮：`van-button`
- 成功/失败提示：`showToast`
- **确认操作：`van-dialog`（声明式）或项目统一的 `AppConfirmDialog` 封装，MUST NOT 使用 `showConfirmDialog` 函数式 API**
- 加载态：`van-loading` 或按钮 `loading` 属性

#### Scenario: 登录表单迁移

- **WHEN** 用户在 `LoginView` 提交登录或注册
- **THEN** 账号、密码字段使用 `van-field`
- **AND** 提交按钮使用 `van-button` 且请求期间显示 loading
- **AND** 失败时通过 Toast 或 Field 错误提示展示错误信息

#### Scenario: 操作成功反馈

- **WHEN** 用户在已迁移页面完成保存类操作且 API 返回成功
- **THEN** 系统通过 Toast 给出成功反馈（若该页面原有成功提示则保持等价体验）

#### Scenario:  destructive 确认统一 van-dialog

- **WHEN** 用户触发删除账单、删除会话、退出登录等需确认的操作
- **THEN** 系统 SHALL 通过声明式 `van-dialog`（或 `AppConfirmDialog`）展示确认框
- **AND** MUST NOT 调用 `showConfirmDialog()` 函数式 API

## ADDED Requirements

### Requirement: 二级页返回导航

从 Tab 页进入的二级路由（如 `/categories`、`/budget`、`/family`、`/charts`、`/report`、`/profile/ai-settings`）SHALL 在顶栏展示返回按钮，点击后导航至路由 `meta.back` 指定路径（或等价父 Tab 页）。

#### Scenario: 从个人中心进入类目管理

- **WHEN** 用户在 `/categories` 点击顶栏返回
- **THEN** 系统 SHALL 导航至 `/profile`

#### Scenario: 从首页进入报表

- **WHEN** 用户在 `/charts` 点击顶栏返回
- **THEN** 系统 SHALL 导航至 `/`

#### Scenario: Tab 根页无返回按钮

- **WHEN** 用户位于 Tab 根页（`/`、`/transactions`、`/add`、`/ai`、`/profile`）
- **THEN** 顶栏 SHALL NOT 显示返回按钮（除非页面自身业务需要）
