## ADDED Requirements

### Requirement: Plan 阶段段间上下文继承

Memory 阶段输出的 `ResolvedContext` SHALL 供 `buildExecutionPlan` 使用。分段路由时，若前段已解析日期/主题，后段无显式日期 SHALL 继承前段 temporal 上下文。

#### Scenario: 第二段继承今天

- **WHEN** 段1 含「今天中午…」、段2 为「下午咖啡6块」
- **THEN** 段2 记账 SHALL 使用同一天日期
