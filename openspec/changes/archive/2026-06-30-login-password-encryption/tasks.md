## 1. 后端密钥与加解密服务（backend/）



- [x] 1.1 在 `backend/.env.example` 增加 `RSA_PRIVATE_KEY`（或 `RSA_PRIVATE_KEY_PATH`）配置说明

- [x] 1.2 新增 `backend/src/scripts/generateRsaKeys.ts`，用于开发环境生成 2048 位 RSA 密钥对

- [x] 1.3 在 `backend/package.json` 增加 `auth:generate-keys` 脚本

- [x] 1.4 实现 `backend/src/services/passwordCryptoService.ts`：`getPublicKey()`、`decryptPassword(encryptedBase64)`，使用 Node `crypto` RSA-OAEP SHA-256

- [x] 1.5 启动时校验私钥配置，缺失时记录错误并在公钥接口返回 503



## 2. 后端认证路由改造（backend/src/routes/）



- [x] 2.1 新增 `GET /api/auth/public-key` 路由，返回 Base64 SPKI 公钥

- [x] 2.2 改造 `POST /api/auth/login`：仅接受 `encryptedPassword`，解密后 bcrypt 校验；明文 `password` 返回 400

- [x] 2.3 改造 `POST /api/auth/register`：仅接受 `encryptedPassword`，解密后 bcrypt 哈希入库

- [x] 2.4 改造 `POST /api/auth/privacy-lock` 与 `POST /api/auth/verify-lock`：密码字段改为 `encryptedPassword`

- [x] 2.5 确保错误响应与日志不泄露明文密码或解密细节



## 3. 前端密码加密工具（frontend/src/utils/）



- [x] 3.1 实现 `frontend/src/utils/passwordCrypto.ts`：拉取并缓存公钥、使用 Web Crypto `RSA-OAEP` 加密并输出 Base64

- [x] 3.2 处理公钥获取失败（展示用户可读错误，禁止明文回退）



## 4. 前端 API 与登录页（frontend/src/api/、frontend/src/views/）



- [x] 4.1 更新 `frontend/src/api/index.ts` 中 `authApi.login` / `register` / `setPrivacyLock` / `verifyLock`，提交前调用加密工具

- [x] 4.2 更新 `frontend/src/views/LoginView.vue`：登录页挂载时预取公钥（可选经 api 封装）

- [x] 4.3 检查其他调用隐私锁 API 的页面（如 `ProfileView.vue`），确保传入明文后由 api 层加密



## 5. 验证与文档



- [x] 5.1 手动验证：注册 → 登录 → 设置隐私锁 → 验证隐私锁全流程

- [x] 5.2 确认网络请求体中无明文 `password` 字段（浏览器 DevTools）

- [x] 5.3 更新 `README.md` 认证相关说明（密钥生成、环境变量、安全注意事项）

