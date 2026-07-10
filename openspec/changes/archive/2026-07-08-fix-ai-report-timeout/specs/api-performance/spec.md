## ADDED Requirements

### Requirement: AI 消费报告接口响应时间

`GET /api/reports/ai-report` SHALL 在 LLM fallback 场景下于 10 秒内返回；在 LLM 正常调用场景下 SHOULD 于 45 秒内返回。前端对该接口的请求 timeout MUST 不小于 45 秒。

#### Scenario: 本地开发 curl 不 canceled

- **WHEN** 开发者携带有效 JWT 请求 `GET /api/reports/ai-report?period=month`
- **THEN** 请求 SHALL 在 45 秒内完成（HTTP 200 或明确 5xx），不得因客户端 15s 默认超时显示 canceled

#### Scenario: LLM 超时后仍返回 200

- **WHEN** LLM 外部 API 响应超过配置的报告 narrative 超时阈值
- **THEN** 接口 SHALL 仍返回 200 及模板 `narrative`
- **AND** 总耗时 SHALL 小于 45 秒
