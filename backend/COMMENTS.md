# 后端代码注释规范

## 目的

帮助快速理解 Express 请求链路、认证安全与数据库访问，注释**不改变运行时行为**。

## 请求链路（登录示例）

```
浏览器 → Vite 代理 (5173→3000)
  → requestLogger（访问日志 + X-Request-Id）
  → cors → express.json
  → /api/auth/login 路由
       → requireDecryptedPassword（RSA 解密）
       → prisma 查用户
       → bcrypt.compare（约 70–120ms，安全设计）
       → jwt.sign → 返回 { token, user }
```

## 注释风格

| 位置 | 写什么 |
|------|--------|
| 文件头 | 模块职责、调用方 |
| 路由 | 方法、路径、业务流程、主要错误码 |
| 安全函数 | 传输层 vs 存储层分工 |
| 配置 | 环境变量、默认值含义 |

## 示例

```typescript
/** 启动时加载 RSA 私钥；登录/注册解密 encryptedPassword 依赖此模块 */
```

```typescript
/** GET /api/auth/public-key — 前端加密密码前拉取公钥，无需登录 */
```

## 禁止项

- 逐行翻译代码
- 注释与实现不一致
- 在注释中写入密码、密钥、Token

## AI / LangChain 模块注释

`backend/src/ai/` 下每个文件顶部应包含：

```typescript
/**
 * [模块名] — LangChain [组件类型]
 * 职责：...
 * Agent 链路位置：Orchestrator → ChatAgent → 本模块
 */
```

- **禁止**在日志或注释中写入 API Key 明文
- Tool 文件须说明 SQL 参数化与 userId 隔离
- RAG 文件须说明 Collection 名称与 metadata 过滤规则
- **`ragAvailable`**（`/api/ai/chat` 响应字段）：`CHROMA_URL` 已配置且 Chroma heartbeat 成功时为 `true`，挂载 RAG Tools；否则为 `false`。精确聚合（本月/历史花费）走 SQL Tool（`get_monthly_spending_summary` 等），不依赖 RAG；语义回忆（「上次三亚」）才用 RAG + SQL 二次验证

## 目录速查

| 目录 | 职责 |
|------|------|
| `src/index.ts` | 应用入口、中间件顺序、路由挂载 |
| `src/routes/` | REST API，按业务域拆分 |
| `src/middleware/` | JWT 鉴权、访问日志、全局错误处理 |
| `src/services/` | RSA 密码、AI 门面（委托 orchestrator） |
| `src/ai/` | LangChain Agent/RAG/Tools/Memory 核心 |
| `src/config/` | Prisma、预设类目、profile 字段 |
| `src/utils/` | Logger、HTTP 层密码解密辅助 |
