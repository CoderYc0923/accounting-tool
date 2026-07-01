## 1. 依赖与配置（backend/）

- [x] 1.1 安装 `pino`、`pino-http`；`pino-pretty` 作为 devDependency
- [x] 1.2 在 `backend/.env.example` 增加 `LOG_LEVEL`、`NODE_ENV` 说明

## 2. 日志模块（backend/src/utils/）

- [x] 2.1 新建 `backend/src/utils/logger.ts`：根据 `NODE_ENV` 选择 pretty/JSON，导出 `logger` 单例
- [x] 2.2 新建 `backend/src/middleware/requestLogger.ts`：封装 `pino-http`，配置 serializers 脱敏 Authorization

## 3. 接入 Express（backend/src/）

- [x] 3.1 在 `index.ts` 最前挂载 `requestLogger`，响应头设置 `X-Request-Id`
- [x] 3.2 改造 `errorHandler`：使用 `logger.error` 记录 stack；生产环境返回通用 500 文案
- [x] 3.3 将 `index.ts`、`passwordCryptoService.ts`、`initDb.ts` 中 `console.*` 替换为 `logger.*`

## 4. 文档

- [x] 4.1 在 `README.md` 或 backend 注释中简述日志配置与 `LOG_LEVEL` 用法

## 5. 验证

- [x] 5.1 本地 `npm run dev` 发起请求，终端可见访问日志（含 method、status、耗时）
- [x] 5.2 故意触发 500，日志含 stack，生产模式下响应不暴露内部 message
- [x] 5.3 登录请求日志中不出现 `encryptedPassword` 明文
