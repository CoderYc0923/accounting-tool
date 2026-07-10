## 1. Logger 与控制台编码（backend/）

- [x] 1.1 新增 `backend/src/utils/consoleEncoding.ts`：在 `win32` 下将 stdout/stderr 设为 UTF-8，必要时执行 `chcp 65001` 兜底
- [x] 1.2 在 `backend/src/index.ts` 最顶部（其他 import 副作用之前）调用控制台编码初始化
- [x] 1.3 修改 `backend/src/utils/logger.ts`：Windows 默认 `colorize: false`；支持 `LOG_COLOR=true` 显式开启彩色输出

## 2. 开发脚本（根目录 + backend/）

- [x] 2.1 视需要更新根目录 `package.json` 的 `dev:backend` / `dev`，在 Windows 子命令前加 UTF-8 代码页设置（与 1.1 不重复破坏跨平台）
- [x] 2.2 在 `backend/.env.example` 补充可选 `LOG_COLOR` 说明（一行注释即可）

## 3. 文档与验证

- [x] 3.1 更新 `README.md`「后端日志」：说明 Windows 乱码原因、已内置处理、仍异常时的 `chcp 65001` / Windows Terminal 建议
- [x] 3.2 在 Windows 终端执行 `npm run dev:backend`，确认输出为 `RSA 密钥已加载`、`服务器已启动`，且无 `[39m` 残留
