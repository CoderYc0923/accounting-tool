## 1. 日志文案与 Logger 简化（backend/）

- [x] 1.1 将 `passwordCryptoService.ts`、`index.ts`、`initDb.ts` 中 logger 中文消息改为英文
- [x] 1.2 简化 `logger.ts`：移除 `consoleStream`/`consoleEncoding`，pretty 直接输出 `process.stdout`
- [x] 1.3 删除 `consoleStream.ts`、`consoleEncoding.ts`、`scripts/dev.mjs`

## 2. 依赖与脚本（backend/）

- [x] 2.1 移除 `iconv-lite` 依赖；`dev` 脚本恢复 `tsx watch src/index.ts`

## 3. 文档与验证

- [x] 3.1 更新 `README.md`：日志用英文的原因；删除 GBK/chcp 相关说明
- [x] 3.2 PowerShell 执行 `npm run dev:backend`，确认 `RSA key loaded`、`Server started` 显示正常
