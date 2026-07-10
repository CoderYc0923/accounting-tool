## MODIFIED Requirements

### Requirement: 全局导航使用 Vant TabBar

主布局 `frontend/src/layouts/MainLayout.vue` SHALL 使用 `van-tabbar` 实现底部六栏导航（首页、账单、记账、报表、**AI 助手**、我的），并 MUST 保留安全区底部 padding（`safe-area-inset-bottom`）。

#### Scenario: Tab 路由切换

- **WHEN** 用户点击底部任一 Tab
- **THEN** 路由跳转到对应 path
- **AND** 当前 Tab 呈激活态（高亮主色）

#### Scenario: 记账 Tab 突出显示

- **WHEN** 用户查看底部导航
- **THEN** 「记账」Tab 相对其他 Tab 视觉突出（凸起或放大，与迁移前意图一致）

#### Scenario: AI 助手 Tab 可访问

- **WHEN** 用户点击「AI 助手」Tab
- **THEN** 路由 SHALL 导航至 `/ai` 并渲染 `AiAssistantView`
