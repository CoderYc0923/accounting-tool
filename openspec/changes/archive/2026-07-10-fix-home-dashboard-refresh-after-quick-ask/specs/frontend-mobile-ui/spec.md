## ADDED Requirements

### Requirement: HomeView Dashboard 写操作后即时刷新

`HomeView.vue` SHALL 在 dashboard 缓存因 AI 写操作失效后自动重新加载数据。刷新 SHALL 不遮挡整页（首屏 loading 除外），仅更新统计卡片与类目列表。

#### Scenario: 同页静默刷新

- **WHEN** 用户在首页 AiQuickAsk 完成成功记账
- **THEN** 页面 SHALL 不出现全屏 loading
- **AND** 今日支出等数字 SHALL 更新为新值
