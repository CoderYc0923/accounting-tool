## 1. 后端优化（backend/）

- [x] 1.1 提取 profile select 常量；`login`/`register` 成功响应返回完整 profile
- [x] 1.2 `passwordCryptoService` 缓存 `KeyObject`，解密复用
- [x] 1.3 `index.ts` 启动时 `await prisma.$connect()` 预热连接

## 2. 前端优化（frontend/）

- [x] 2.1 `userStore` 增加 `setProfile`；`LoginView` 登录/注册成功后使用响应 profile，跳过 `fetchProfile`
- [x] 2.2 `frontend/package.json` dev 脚本增加 Node 堆内存上限，缓解 Vite OOM

## 3. 文档与验证

- [x] 3.1 README 补充：login 耗时主要来自 bcrypt；Network 排查；优化后少一次 profile 请求
- [x] 3.2 DevTools Network 验证：登录后仅 1 次 `/api/auth/login`，无紧跟 `/api/auth/profile`；总耗时较优化前减少
