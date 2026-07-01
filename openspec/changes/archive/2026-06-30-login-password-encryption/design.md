## Context

当前 `backend/src/routes/auth.ts` 已在数据库存储层使用 `bcryptjs` 对密码做单向哈希；`frontend/src/views/LoginView.vue` 通过 axios 将明文 `password` 放入 JSON 请求体。本地开发通常为 HTTP，传输层无 TLS 保护，需增加应用层密码加密以满足「不在网络上传明文密码」的要求。

约束：保持 Express + Vue3 技术栈；不修改 MySQL 表结构；RSA 实现优先使用 Node `crypto` 与浏览器 Web Crypto API，避免引入重型依赖。

## Goals / Non-Goals

**Goals:**

- 登录、注册、隐私锁相关接口的密码字段改为 RSA 加密传输
- 提供公钥下发接口，前端提交前加密
- 服务端解密后复用现有 bcrypt 校验/哈希逻辑
- 明确配置项与密钥管理方式

**Non-Goals:**

- 不替代 HTTPS（生产环境仍应启用 TLS）
- 不实现完整的端到端加密或零知识认证
- 不改造 JWT 签发机制
- 不迁移历史用户密码（存储格式不变）

## Decisions

### 1. 加密方案：RSA-OAEP + SHA-256

- **选择**：2048 位 RSA 密钥对，OAEP padding，SHA-256
- **理由**：浏览器 Web Crypto `RSA-OAEP` 与 Node `crypto.privateDecrypt` 原生支持，互操作性好
- **备选**：AES 对称加密需额外安全通道分发密钥，不适合公钥场景；仅依赖 HTTPS 在本地开发无法满足需求

### 2. API 契约

| 接口 | 变更 |
|------|------|
| `GET /api/auth/public-key` | **新增**，返回 `{ publicKey: string }`（SPKI Base64，无 PEM 头尾） |
| `POST /api/auth/login` | 请求体：`username`, `encryptedPassword`（必填）；拒绝仅含 `password` |
| `POST /api/auth/register` | 同上，另含可选 `nickname` |
| `POST /api/auth/privacy-lock` | `encryptedPassword` 替代明文 `password`（`enabled: false` 时无需密码） |
| `POST /api/auth/verify-lock` | `encryptedPassword` 替代明文 `password` |

**向后兼容**：首版不兼容明文 `password`，直接 400，避免静默降级降低安全性。

### 3. 密钥管理

- 环境变量 `RSA_PRIVATE_KEY`（PKCS#8 PEM，多行用 `\n` 转义或文件路径 `RSA_PRIVATE_KEY_PATH`）
- 启动时由私钥导出公钥，避免公私密钥不一致
- 开发环境可提供 `npm run auth:generate-keys` 脚本生成密钥对并写入 `.env.example` 说明
- 私钥不得提交到 Git

### 4. 模块划分

**后端**

- `backend/src/services/passwordCryptoService.ts`：`getPublicKey()`、`decryptPassword(encryptedBase64: string): string`
- `backend/src/routes/auth.ts`：在 login/register/privacy-lock/verify-lock 入口调用解密；新增 `GET /public-key`
- `backend/src/middleware/validateEncryptedPassword.ts`（可选）：统一校验 `encryptedPassword` 存在性

**前端**

- `frontend/src/utils/passwordCrypto.ts`：`fetchPublicKey()`、`encryptPassword(plain: string): Promise<string>`
- `frontend/src/api/index.ts`：`authApi` 在 login/register/setPrivacyLock/verifyLock 前自动加密，或由各调用方经封装函数提交
- `frontend/src/views/LoginView.vue`：调用封装后的 API，不在组件内处理明文以外的传输

公钥可缓存在内存（Pinia 或模块级变量），登录页 `onMounted` 预取。

### 5. 错误与安全

- 解密失败统一返回 `400` +「密码格式无效」
- 登录失败仍返回「用户名或密码错误」，防止用户枚举
- 日志中禁止打印解密后的密码或完整密文
- RSA 密文长度固定区间，可设最大 Base64 长度防滥用

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| RSA 无法防止已登录设备上的键盘记录 | 存储层 bcrypt + 生产 HTTPS；应用层加密主要防传输嗅探 |
| 无私钥配置导致服务不可用 | 启动时校验密钥；公钥接口 503 时前端展示配置提示 |
| Web Crypto 在极旧浏览器不可用 | 项目目标为现代移动浏览器；文档注明最低版本 |
| 每次登录多一次公钥请求 | 前端缓存公钥至会话结束 |

## Migration Plan

1. 部署前生成 RSA 密钥对并配置环境变量
2. 先后端上线（新接口 + 拒绝明文），再前端上线（仅发密文）
3. 回滚：还原前后端版本；数据库无变更无需回滚
4. 验证：注册新用户 → 登录 → 设置/验证隐私锁全流程

## Open Questions

- 生产环境是否已有 HTTPS 终止层（不影响本方案，但应文档化双重保护）
- 是否需要在 OpenAPI/README 中补充请求示例（实现阶段一并更新）
