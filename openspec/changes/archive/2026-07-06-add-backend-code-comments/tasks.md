## 1. 规范与工具（backend/ + .cursor/）

- [x] 1.1 新增 `.cursor/rules/backend-comments.mdc`：中文注释要求、globs `backend/**/*.ts`
- [x] 1.2 新增 `backend/COMMENTS.md`：注释风格、示例、禁止项

## 2. P0 核心链路注释

- [x] 2.1 注释 `backend/src/index.ts`（启动、中间件顺序、路由挂载）
- [x] 2.2 注释 `middleware/auth.ts`、`middleware/requestLogger.ts`
- [x] 2.3 注释 `routes/auth.ts`、`services/passwordCryptoService.ts`、`utils/passwordCryptoHttp.ts`

## 3. P1 基础设施与其余路由

- [x] 3.1 注释 `config/db.ts`、`config/userProfile.ts`、`config/categories.ts`
- [x] 3.2 注释 `utils/logger.ts`
- [x] 3.3 注释 `routes/transactions.ts`、`routes/categories.ts`、`routes/budgets.ts`、`routes/families.ts`、`routes/reports.ts`

## 4. P2 服务与脚本

- [x] 4.1 注释 `services/aiService.ts`
- [x] 4.2 注释 `scripts/initDb.ts`、`scripts/generateRsaKeys.ts`

## 5. 文档

- [x] 5.1 README 增加「阅读后端代码」：目录职责表 + 登录请求链路说明
