## Why

用户问「这个月我花了多少了」时，chatAgent 有时**不调用** `get_monthly_spending_summary`，直接回复「总支出为 0 元」。已复现：数据库本月有 3 笔共 36 元，但 `actionResults` 为空、LLM 编造 0。此前变更（`fix-ai-chat-monthly-spending-query`）已新增 Tool 与 Prompt，但仅靠 Prompt 无法约束 glm-4-flash 等模型稳定选 Tool，需服务端**强制查账**保障。

## What Changes

- 新增查账意图识别模块（`spendingQueryIntent.ts`）：识别「本月/上周/近7天花了多少」等聚合问法，解析 relativePeriod / month / type
- chatAgent 执行链路增加 **Tool 强制兜底**：命中查账意图时，若 Agent 未调用 `get_monthly_spending_summary`（或等价聚合 Tool），服务端自动执行 SQL 聚合并将结果注入二次回复（或直接用模板组织回复）
- Agent 执行后校验：回复含金额但 intermediateSteps 无 SQL 聚合 Tool → 记录 warn 并触发强制查账重试
- 单元测试：意图识别 + 强制查账路径（mock DB）
- 集成验证：用户 `98934b1d-...` 场景「这个月我花了多少了」返回 36 元

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `ai-chat-assistant`：月度花费问答 MUST 由服务端保障（不仅依赖 LLM 自觉调 Tool）；补充强制查账与校验场景
- `ai-agent-platform`：chatAgent 增加查账意图路由与 Tool 调用兜底机制

## Impact

- **backend/**：`chatAgent.ts`、新增 `spendingQueryIntent.ts`、可能 `getMonthlySpendingSummary` 导出复用函数
- **frontend/**：无变更（API 契约不变）
- **database/**：无变更
