## 1. GBK 转码输出（backend/）

- [x] 1.1 新增 `backend/src/utils/consoleStream.ts`：检测 Windows 代码页，CP936 时用 `iconv-lite` GBK 转码写入 stdout
- [x] 1.2 修改 `backend/src/utils/logger.ts`：pretty 输出接入 `consoleStream`
- [x] 1.3 在 `backend/package.json` 添加 `iconv-lite` 依赖及 `@types`（如需）

## 2. dev 脚本（backend/）

- [x] 2.1 修改 `backend/package.json` 的 `dev` 为 `chcp 65001 >nul 2>&1 && tsx watch src/index.ts`（Windows cmd 兼容；非 Windows 需 cross-platform 包装或条件脚本）

## 3. 文档与验证

- [x] 3.1 更新 `README.md`：说明 Agent 验证与用户 PowerShell 差异；CP936 自动转码；可选 PowerShell UTF-8 设置
- [x] 3.2 在 PowerShell 执行 `npm run dev:backend`，确认 `RSA 密钥已加载`、`服务器已启动` 无乱码
