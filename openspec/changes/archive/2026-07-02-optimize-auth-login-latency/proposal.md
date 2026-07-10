## Why

用户反馈 `POST /api/auth/login`（经 Vite 代理 `localhost:5173`）响应慢。实测后端单次 login 约 **120–230ms**（其中 `bcrypt.compare` 约 70–120ms，属安全设计），但前端完整登录链路包含 **RSA 加密 → login → fetchProfile** 三次串行请求，用户感知延迟约 **300–500ms+**；冷启动首次 DB 查询额外 +100ms。另 Vite dev 启动出现 **heap OOM** 与 **12s 冷启动**，会放大「整站卡顿」感受。需要在不改变 RSA 传输安全前提下优化链路并补充可观测性。

## What Changes

- **登录/注册响应合并 profile**：`POST /login`、`POST /register` 直接返回与 `GET /profile` 相同字段，前端登录后跳过 `fetchProfile()`（或仅作 fallback）
- **启动时 DB 预热**：`start()` 中 `await prisma.$connect()`，避免首请求建立连接延迟
- **缓存 RSA 私钥 KeyObject**：`passwordCryptoService` 解密时复用 `createPrivateKey` 结果，避免每次 `privateDecrypt` 解析 PEM
- **HTTP 访问日志补充耗时**：确认 `pino-http` 记录 `responseTime`，便于后续排查慢接口
- **前端 dev 内存**：`frontend` dev 脚本增加 `NODE_OPTIONS=--max-old-space-size=4096`，缓解 Vite OOM
- **README**：补充登录链路耗时说明（bcrypt  intentionally slow）与 DevTools Network 排查指引

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `user-auth-transport-security`：login/register 成功响应 MUST 包含完整 profile 字段，减少二次请求

## Impact

- **backend/**：`routes/auth.ts`、`services/passwordCryptoService.ts`、`index.ts`
- **frontend/**：`views/LoginView.vue`、`stores/user.ts`、`api/index.ts`
- **frontend/package.json**：dev 脚本 NODE_OPTIONS
- **database/**：无变更
