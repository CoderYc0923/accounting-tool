# production-security

## ADDED Requirements

### Requirement: HTTP 安全响应头

系统在生产环境 SHALL 通过 `helmet` 中间件设置安全 HTTP 响应头，包括 `X-Content-Type-Options`、`X-Frame-Options`、`Strict-Transport-Security`（HTTPS 启用后）及 Content-Security-Policy 基础策略。

#### Scenario: 生产响应包含安全头

- **WHEN** 客户端请求任意 `/api/*` 端点且 `NODE_ENV=production`
- **THEN** 响应头包含 `X-Content-Type-Options: nosniff`
- **AND** 响应头包含 `X-Frame-Options: DENY` 或等效 CSP frame-ancestors 限制

#### Scenario: 开发环境不阻断调试

- **WHEN** `NODE_ENV=development`
- **THEN** helmet CSP 策略允许 Vite HMR 所需资源
- **AND** 不因 CSP 阻断本地开发

### Requirement: CORS 白名单

系统 SHALL 通过环境变量 `CORS_ORIGIN` 配置允许的跨域来源，禁止生产环境使用通配符 `*`。

#### Scenario: 允许的来源可访问

- **WHEN** 前端从 `CORS_ORIGIN` 中配置的来源发起带 `Authorization` 的请求
- **THEN** 响应包含正确的 `Access-Control-Allow-Origin`
- **AND** 预检 OPTIONS 请求正常通过

#### Scenario: 未授权来源被拒绝

- **WHEN** 请求来源不在 `CORS_ORIGIN` 白名单中
- **THEN** 浏览器 CORS 策略阻止跨域读取响应

### Requirement: 分级 API 限流

系统 SHALL 对 API 请求实施分级 rate limiting：

- 全局限流：100 请求 / 分钟 / IP
- 认证端点（`/api/auth/login`、`/api/auth/register`）：5 请求 / 15 分钟 / IP

#### Scenario: 正常请求不受限

- **WHEN** 同一 IP 在 1 分钟内发起少于 100 次 API 请求
- **THEN** 所有请求正常处理

#### Scenario: 登录暴力破解被阻断

- **WHEN** 同一 IP 在 15 分钟内对 `/api/auth/login` 发起超过 5 次请求
- **THEN** 后续请求返回 429 及 `{ message: '请求过于频繁，请稍后再试' }`

### Requirement: 启动时环境变量校验

系统 SHALL 在启动时校验关键环境变量，生产环境缺失则拒绝启动。

#### Scenario: 生产环境 JWT 密钥校验

- **WHEN** `NODE_ENV=production` 且 `JWT_SECRET` 未设置或少于 32 字符
- **THEN** 进程退出并记录明确错误日志
- **AND** 服务不监听端口

#### Scenario: 开发环境允许默认值

- **WHEN** `NODE_ENV=development` 且 `JWT_SECRET` 未设置
- **THEN** 服务正常启动（可使用开发默认值）
- **AND** 日志输出警告提示生产环境必须配置

### Requirement: 输入校验

所有接受请求体的 API 端点 SHALL 使用 zod schema 校验输入，校验失败返回 400。

#### Scenario: 非法输入被拒绝

- **WHEN** 客户端提交不符合 schema 的请求体（如负数金额、超长字符串）
- **THEN** 服务端返回 400 及描述性错误信息
- **AND** 不执行数据库写操作

#### Scenario: 合法输入正常处理

- **WHEN** 请求体通过 zod 校验
- **THEN** 路由 handler 收到类型安全的 parsed 数据

### Requirement: SQL 注入防护

系统 SHALL 禁止在 SQL 查询中拼接用户输入字符串。所有 raw SQL MUST 使用参数化占位符（`?`）。

#### Scenario: Raw SQL 使用参数化

- **WHEN** 路由使用 `query()` 执行原始 SQL
- **THEN** 所有用户可控值通过参数数组传入
- **AND** SQL 字符串中不包含模板插值或字符串拼接

#### Scenario: Prisma 查询默认安全

- **WHEN** 路由使用 `prisma.*` 方法
- **THEN** 查询条件通过 Prisma API 传递，不使用 `$queryRawUnsafe` 拼接用户输入

### Requirement: 资源归属校验（IDOR 防护）

所有涉及用户资源的读/写/删操作 SHALL 验证资源归属当前登录用户（`req.userId`）。家庭 scope 资源 SHALL 额外验证家庭成员关系。

#### Scenario: 访问他人账单被拒绝

- **WHEN** 用户 A 尝试读取或修改用户 B 的 transaction ID
- **THEN** 服务端返回 404（不泄露资源是否存在）

#### Scenario: 家庭成员可访问家庭账单

- **WHEN** 用户是某 family 的成员且 transaction scope 为 family
- **THEN** 允许读取该 family 下的共享账单

### Requirement: 生产环境信息泄露防护

系统在生产环境 SHALL 禁用 debug 路由，且 500 错误响应不暴露内部堆栈或 SQL 详情。

#### Scenario: Debug 路由不可用

- **WHEN** `NODE_ENV=production` 且客户端请求 `/api/debug/*`
- **THEN** 返回 404

#### Scenario: 500 错误不泄露细节

- **WHEN** 生产环境发生未捕获异常
- **THEN** 客户端收到 `{ message: '服务器错误' }`
- **AND** 完整错误信息仅写入服务端日志

### Requirement: 请求体大小限制

系统 SHALL 将默认 JSON 请求体大小限制为 1MB。备份相关接口可单独放宽至 10MB。

#### Scenario: 超大请求被拒绝

- **WHEN** 客户端提交超过 1MB 的 JSON 请求体（非备份接口）
- **THEN** 服务端返回 413 或 400
- **AND** 不解析请求体

### Requirement: BYOK 密钥加密存储

用户 DeepSeek API Key MUST 使用 AES-256-GCM 加密后存入 `user_llm_credentials.encrypted_key`。生产环境 `AI_KEY_ENCRYPTION_SECRET` 缺失或长度不足 32 字符时 SHALL 拒绝启动。

#### Scenario: API 不返回明文 Key

- **WHEN** 客户端 GET `/api/ai/credentials/status`
- **THEN** 响应 SHALL 仅含 `configured` 与 `hint` 掩码，不含完整 Key

### Requirement: AI 路由独立限流

`/api/ai/*` 路由 SHALL 有独立 rate limit，上限 SHALL 不超过 20 请求/分钟/用户（或等效 IP+user 组合策略）。

#### Scenario: AI 限流触发

- **WHEN** 用户在 1 分钟内发起超过限流阈值的 AI 请求
- **THEN** 系统 SHALL 返回 429

### Requirement: RAG 用户数据隔离

向量检索 MUST 强制 `userId` metadata 过滤；chatAgent 不得返回其他用户的交易或报告文档。

#### Scenario: 跨用户检索隔离

- **WHEN** 用户 A 执行 RAG 检索
- **THEN** 结果集 SHALL NOT 包含用户 B 的向量文档
