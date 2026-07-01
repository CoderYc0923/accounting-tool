## Why

当前登录/注册请求在 HTTP 层以 JSON 明文传输密码，存在被中间人窃听或日志泄露的风险。虽然数据库侧已使用 bcrypt 存储哈希，但传输链路仍不符合「密码不以明文离开客户端」的安全要求，需要补齐传输层密码保护。

## What Changes

- 新增后端 RSA 密钥对与公钥下发接口，用于客户端加密敏感字段
- 登录、注册、隐私锁相关接口改为接收加密后的密码密文，服务端解密后再走现有 bcrypt 校验/哈希流程
- 前端在提交前使用公钥加密密码，请求体中不再出现明文密码
- 补充 `.env` 配置项（RSA 私钥/公钥或密钥生成说明）与开发环境文档
- **BREAKING**：`POST /api/auth/login`、`POST /api/auth/register`、`POST /api/auth/privacy-lock`、`POST /api/auth/verify-lock` 请求体字段从明文 `password` 调整为加密载荷（保留向后兼容策略见 design）

## Capabilities

### New Capabilities

- `user-auth-transport-security`：定义登录/注册/隐私锁场景下密码传输加密、公钥获取、服务端解密与错误处理的验收要求

### Modified Capabilities

- （无）项目尚无已归档的 `openspec/specs/` 基线规格

## Impact

- **backend/**：`backend/src/routes/auth.ts`、新增 `backend/src/services/cryptoService.ts`（或 `backend/src/utils/passwordCrypto.ts`）、`backend/src/config/` 密钥配置、`.env.example`
- **frontend/**：`frontend/src/views/LoginView.vue`、`frontend/src/api/index.ts`、新增 `frontend/src/utils/passwordCrypto.ts`
- **database/**：无表结构变更（仍使用 `password_hash` / `privacy_lock_hash` 存 bcrypt）
- **依赖**：后端可能新增 `node-forge` 或使用 Node 内置 `crypto`；前端使用 Web Crypto API 或 `jsencrypt`（优先零依赖 Web Crypto + 后端 Node crypto）
