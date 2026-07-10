# api-performance

## ADDED Requirements

### Requirement: 列表接口分页

所有返回集合数据的 API 端点（如账单列表、备份列表）SHALL 支持分页参数 `page`（默认 1）和 `pageSize`（默认 20，最大 100），响应包含 `total`、`page`、`pageSize` 及 `data` 字段。

#### Scenario: 默认分页

- **WHEN** 客户端请求 `GET /api/transactions` 不带分页参数
- **THEN** 返回第 1 页，每页 20 条
- **AND** 响应包含 `total` 总数

#### Scenario: 自定义分页

- **WHEN** 客户端请求 `GET /api/transactions?page=2&pageSize=50`
- **THEN** 返回第 2 页 50 条记录
- **AND** `pageSize` 超过 100 时截断为 100

### Requirement: 单接口 SQL 查询数量限制

单个 API 端点的数据库查询 SHOULD 不超过 3 条 SQL。超出时 MUST 在代码注释中说明理由。

#### Scenario: Dashboard 并行查询

- **WHEN** `GET /api/reports/dashboard` 需要多条统计查询
- **THEN** 使用 `Promise.all` 并行执行
- **AND** 总 SQL 条数不超过 6 条（现有端点），后续优化目标合并至 2 条以内

### Requirement: 日期范围查询替代 DATE_FORMAT

涉及 `transactions.transaction_date` 的月度/范围统计 SHALL 使用日期范围比较（`>= start AND < end`），禁止在 WHERE 条件中对列使用 `DATE_FORMAT()` 函数。

#### Scenario: 月度统计使用范围查询

- **WHEN** 查询 2026 年 7 月的支出统计
- **THEN** SQL 条件为 `transaction_date >= '2026-07-01' AND transaction_date < '2026-08-01'`
- **AND** 不使用 `DATE_FORMAT(transaction_date, '%Y-%m') = '2026-07'`

### Requirement: 复合索引覆盖高频查询

`transactions` 表 SHALL 包含复合索引 `(user_id, deleted_at, transaction_date)`，覆盖列表查询与月度统计。

#### Scenario: 索引存在于 DDL

- **WHEN** 查看 `database/schema.sql`
- **THEN** 存在 `idx_transactions_user_deleted_date` 索引
- **AND** `database/SCHEMA.md` 同步说明该索引用途

### Requirement: 数据库连接池配置

生产环境数据库连接池 SHALL 限制最大连接数为 10，适配 2G 内存服务器。

#### Scenario: 生产连接池限制

- **WHEN** `NODE_ENV=production`
- **THEN** Prisma / mysql2 连接池 `connectionLimit` 为 10

### Requirement: 前端路由懒加载

所有前端页面组件 SHALL 使用动态 import 懒加载（`() => import(...)`）。

#### Scenario: 路由配置使用懒加载

- **WHEN** 查看 `frontend/src/router/index.ts`
- **THEN** 所有 `component` 字段使用动态 import
- **AND** 不存在静态 import 页面组件

### Requirement: 前端生产构建分包

前端生产构建 SHALL 将 vue、vant、chart.js 分离为独立 chunk，减少首屏加载体积。

#### Scenario: 构建产物包含独立 chunk

- **WHEN** 执行 `npm run build`（frontend）
- **THEN** `dist/assets/` 中包含独立的 vue、vant、charts chunk 文件
- **AND** 各 chunk 文件名含 content hash

### Requirement: 静态资源缓存

生产环境 Nginx SHALL 对带 content hash 的静态资源设置 `Cache-Control: public, max-age=31536000, immutable`。

#### Scenario: JS/CSS 长期缓存

- **WHEN** 客户端请求 `/assets/index-abc123.js`
- **THEN** 响应头 `Cache-Control` 包含 `max-age=31536000`
- **AND** Nginx 启用 gzip 压缩

### Requirement: API 响应 gzip 压缩

生产环境 Nginx SHALL 对 JSON API 响应启用 gzip 压缩。

#### Scenario: JSON 响应被压缩

- **WHEN** 客户端请求 `/api/reports/dashboard` 且 Accept-Encoding 包含 gzip
- **THEN** 响应使用 gzip 编码
- **AND** 响应头包含 `Content-Encoding: gzip`

### Requirement: AI 消费报告接口响应时间

`GET /api/reports/ai-report` SHALL 在 LLM fallback 场景下于 10 秒内返回；在 LLM 正常调用场景下 SHOULD 于 45 秒内返回。前端对该接口的请求 timeout MUST 不小于 45 秒。

#### Scenario: 本地开发 curl 不 canceled

- **WHEN** 开发者携带有效 JWT 请求 `GET /api/reports/ai-report?period=month`
- **THEN** 请求 SHALL 在 45 秒内完成（HTTP 200 或明确 5xx），不得因客户端 15s 默认超时显示 canceled

#### Scenario: LLM 超时后仍返回 200

- **WHEN** LLM 外部 API 响应超过配置的报告 narrative 超时阈值
- **THEN** 接口 SHALL 仍返回 200 及模板 `narrative`
- **AND** 总耗时 SHALL 小于 45 秒
