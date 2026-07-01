## Context

现状调研（`backend/src/`）：

| 位置 | 现状 |
|------|------|
| `index.ts` | `console.log` 启动成功、`console.error` 启动失败 |
| `middleware/auth.ts` | `errorHandler` 直接 `console.error(err)` |
| `passwordCryptoService.ts` | `console.log/error` 密钥加载 |
| `initDb.ts` | `console.log` 初始化完成 |
| 路由层 | **无**请求日志、**无**业务日志 |

无 log level、无 requestId、无 JSON 结构化输出，无法对接企业常见的日志采集（容器 stdout → Loki/ELK）。

## Goals / Non-Goals

**Goals:**

- 统一 Logger API：`logger.info/warn/error/debug`
- 每个 HTTP 请求自动记录访问日志（含耗时、状态码）
- 未捕获异常记录 stack，但对客户端仍返回通用 500（不泄露内部细节）
- 开发可读、生产 JSON
- 为后续接入日志平台预留标准输出格式

**Non-Goals:**

- 不引入分布式追踪（OpenTelemetry/Jaeger）
- 不建设日志存储与检索 UI
- 不要求所有路由手写业务日志（先基础设施 + 错误/访问日志）

## Decisions

### 1. 选用 Pino 而非 Winston

| 选项 | 结论 |
|------|------|
| **pino** ✓ | 性能好、JSON 原生、Express 生态成熟（`pino-http`） |
| winston | 灵活但更重，对本项目体量偏重 |
| 继续 console | 无法满足结构化与级别控制 |

### 2. 模块结构

```
backend/src/
  utils/logger.ts      # createLogger(), 导出单例 logger
  middleware/
    requestLogger.ts     # pino-http 封装（或直接在 index 挂载）
```

`index.ts` 挂载顺序：

```
requestLogger  →  cors/json  →  routes  →  errorHandler
```

### 3. 日志格式

**开发**（`NODE_ENV !== 'production'`）：

- `pino-pretty`：彩色、人类可读

**生产**：

- 单行 JSON：`{"level":30,"time":...,"msg":"request completed","reqId":"...","method":"GET","url":"/api/health","statusCode":200,"responseTime":12}`

### 4. Request ID

- `pino-http` 自动生成 `req.id`，响应头可选回写 `X-Request-Id` 便于前后端联调

### 5. 错误处理

```typescript
// errorHandler
logger.error({ err, reqId: req.id }, 'Unhandled error');
res.status(500).json({ message: '服务器错误' }); // 生产不向客户端暴露 err.message
```

开发环境可保留 `err.message` 便于调试（通过 `NODE_ENV` 区分）。

### 6. 敏感信息

以下字段/内容 **MUST NOT** 出现在日志中：

- `password`、`encryptedPassword`、`password_hash`
- `Authorization` 完整值（可记 `Bearer ***`）
- RSA 私钥、JWT payload 全文

`pino-http` 配置 `serializers` 脱敏 `req.headers.authorization`。

### 7. 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `LOG_LEVEL` | `debug`（dev）/ `info`（prod） | trace/debug/info/warn/error |
| `NODE_ENV` | — | 控制 pretty vs JSON |

## 与企业实践的对齐

```
┌─────────────┐     stdout JSON      ┌──────────────┐
│  Express    │ ──────────────────▶  │ Docker / K8s │
│  + pino     │                      │ 日志采集      │
└─────────────┘                      └──────┬───────┘
                                            ▼
                                     Loki / ELK（后续）
```

本变更只做到 **stdout 结构化**，这是企业部署最常见的第一步；集中检索平台可等项目上测试环境再开独立变更。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 日志过多影响磁盘/性能 | 默认 info；生产可调 warn |
| 意外打印敏感字段 | serializers + code review 规范 |
| pino-pretty 仅 devDependency | 生产 bundle 不包含 pretty |

## Open Questions

- 生产 `errorHandler` 是否完全隐藏 `err.message`（建议：是）
- 是否在 health 接口跳过访问日志（可选，减少噪音）
