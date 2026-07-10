## 1. Logger 主进程输出（backend/）

- [x] 1.1 修改 `backend/src/utils/logger.ts`：首行 import `consoleEncoding`；开发环境用 `pinoPretty()` 同步 stream 替代 worker `transport`
- [x] 1.2 调整 `consoleEncoding.ts`：`chcp 65001` 使用 `stdio: 'ignore'` 避免 Active code page 输出污染终端

## 2. 简化开发脚本（根目录）

- [x] 2.1 恢复 `package.json` 的 `dev:backend` 为 `npm run dev --prefix backend`
- [x] 2.2 删除无效的 `scripts/dev-backend.mjs`

## 3. 文档与验证

- [x] 3.1 更新 `README.md`：说明 RSA 与乱码无关；根因是 Windows 编码 + Pino worker；列出修复方式
- [x] 3.2 Windows 执行 `npm run dev:backend`，确认 `RSA 密钥已加载`、`服务器已启动` 无乱码
