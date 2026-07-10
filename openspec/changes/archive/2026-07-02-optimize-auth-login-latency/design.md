## Context

### 实测数据（本地 Windows，Docker MySQL）

| 步骤 | 耗时 |
|------|------|
| `POST /api/auth/login`（冷） | ~230ms |
| `POST /api/auth/login`（热） | ~120ms |
| `bcrypt.compare` 单独 | ~72ms |
| `GET /api/auth/public-key` | ~31ms |
| `GET /api/auth/profile` | ~58ms |
| 经 Vite 5173 代理 login | ~139ms |

**结论**：后端 login 本身并非「秒级慢」，主要耗时在 **bcrypt 故意设计的 CPU 成本**（安全特性）。用户感知的「慢」来自：

1. 前端串行：`encryptPassword` → `login` → `fetchProfile`
2. 首次请求 DB 连接冷启动
3. Vite dev OOM/慢启动（环境问题，非 login 逻辑）

curl 直打 login 与浏览器体验差异：浏览器还会等 profile 与页面跳转。

### 登录链路（当前）

```
LoginView.submit
  → encryptPassword (Web Crypto RSA-OAEP)
  → POST /api/auth/login
       → RSA decrypt (~1ms)
       → prisma.users.findUnique
       → bcrypt.compare (~70-120ms)  ← 主要耗时
       → jwt.sign
  → fetchProfile (额外 round-trip ~60ms)
  → router.push('/')
```

## Goals / Non-Goals

**Goals:**

- 减少用户可见登录完成时间（目标：去掉 profile 二次请求，整体 -50~100ms）
- 消除首请求 DB 连接额外延迟
- 保持 RSA 传输加密与 bcrypt 强度不变

**Non-Goals:**

- 降低 bcrypt cost（安全风险）
- 改用明文密码或去掉 RSA
- 引入 Redis 会话等重型架构

## Decisions

### 1. login/register 返回完整 profile

提取 `profileSelect` 常量，`login`/`register` 成功后 `findUnique` 带相同 select，响应：

```json
{ "token": "...", "user": { "id", "username", "nickname", "avatar", ... } }
```

前端 `LoginView`：`userStore.setToken` + `userStore.setProfile(data.user)`，不再 `await fetchProfile()`。

### 2. 启动预热 Prisma

```typescript
await prisma.$connect();
await initSystemCategories();
```

### 3. 缓存 RSA KeyObject

```typescript
let privateKey: KeyObject | null = null;
// initPasswordCrypto 时 createPrivateKey 一次
// decryptPassword 使用 privateKey
```

### 4. Vite dev 内存

```json
"dev": "cross-env NODE_OPTIONS=--max-old-space-size=4096 vite"
```

或使用 `node --max-old-space-size=4096 node_modules/vite/bin/vite.js` 避免新增依赖。

## Risks / Trade-offs

- **[Trade-off] login 响应体变大** → profile 字段有限，可接受
- **[Risk] 前端依赖 login 返回 profile** → register 同步改造；旧客户端仍可调 profile

## Migration Plan

1. 后端 auth 路由 + crypto 缓存 + DB 预热
2. 前端 LoginView / userStore
3. 本地 Network 面板验证 login 后无 profile 请求
4. 无 DB 迁移

## Open Questions

- 是否需要在 login 响应中返回 `Set-Cookie` — 当前 JWT 在 body，保持不变
