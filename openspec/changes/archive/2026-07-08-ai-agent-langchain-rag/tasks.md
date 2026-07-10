## 1. 依赖与基础设施

- [x] 1.1 `backend/package.json` 添加 langchain 依赖（`langchain`、`@langchain/core`、`@langchain/openai`、`@langchain/community`）
- [x] 1.2 `backend/.env.example` 与 `.env.production.example` 增加 `CHROMA_URL`、`AI_KEY_ENCRYPTION_SECRET`
- [x] 1.3 `docker-compose.prod.yml` 增加 chromadb 服务与 volume
- [x] 1.4 `backend/src/config/env.ts` 校验 AI 相关 env（生产环境 encryption secret 长度）

## 2. 数据库

- [x] 2.1 `database/schema.sql` 新增 4 张 AI 表及索引
- [x] 2.2 `database/migrations/002-add-ai-tables.sql` 供已有库升级
- [x] 2.3 `backend/prisma/schema.prisma` 同步新 model 与关系
- [x] 2.4 `database/SCHEMA.md` 更新 ER 图与 AI 表说明
- [x] 2.5 运行 `prisma generate` 验证 client 生成成功

## 3. AI 核心 — Model & Key Vault

- [x] 3.1 创建 `backend/src/ai/keyVault.ts`（AES-256-GCM 加解密 + 注释）
- [x] 3.2 创建 `backend/src/ai/langchain/models/modelFactory.ts`（智谱平台 / DeepSeek BYOK）
- [x] 3.3 创建 `backend/src/ai/langchain/prompts/` 四个 Prompt 模板文件
- [x] 3.4 创建 `backend/src/ai/orchestrator.ts`（路由 Agent + 降级链）

## 4. AI 核心 — SQL Tools

- [x] 4.1 创建 `queryTransactions.ts` Tool（参数化 SQL + userId 隔离）
- [x] 4.2 创建 `getBudgetStatus.ts` Tool
- [x] 4.3 创建 `getCategoryBreakdown.ts` Tool
- [x] 4.4 创建 `listCategories.ts` Tool

## 5. AI 核心 — RAG Pipeline

- [x] 5.1 创建 `backend/src/ai/langchain/rag/embeddings.ts`（智谱 embedding-2）
- [x] 5.2 创建 `vectorStore.ts`（Chroma 三 Collection + userId filter）
- [x] 5.3 创建 `loaders/transactionLoader.ts` 与 knowledge loader
- [x] 5.4 创建 `retrievers.ts` 并注册 `createRetrieverTool`
- [x] 5.5 实现交易 CRUD 钩子增量索引（transactions route）
- [x] 5.6 创建 `docs/ai-knowledge/` 初始财务知识 Markdown（≥3 篇）
- [x] 5.7 创建 knowledge 全量索引脚本 `backend/src/scripts/indexKnowledge.ts`

## 6. AI 核心 — Agents & Memory

- [x] 6.1 创建 `parseAgent.ts`（Chain + StructuredOutput + 学习规则优先）
- [x] 6.2 创建 `reportAgent.ts`（SQL 数据注入 + narrative + 写 report_summaries）
- [x] 6.3 创建 `budgetAgent.ts`（StructuredOutput 建议 JSON）
- [x] 6.4 创建 `prismaMessageHistory.ts`（LangChain Memory 适配）
- [x] 6.5 创建 `chatAgent.ts`（ToolCallingAgent + SQL Tools + RAG Tools + Memory）
- [x] 6.6 重构 `aiService.ts` 为薄门面委托 orchestrator

## 7. API 路由

- [x] 7.1 创建 `backend/src/schemas/ai.ts`（zod 校验 chat/credentials/budget）
- [x] 7.2 创建 `backend/src/routes/ai.ts`（chat、sessions、credentials、reindex、budget-suggestions）
- [x] 7.3 `backend/src/index.ts` 挂载 `/api/ai` + AI 独立 rate limit
- [x] 7.4 改造 `reports.ts` ai-report 返回 `narrative` 字段
- [x] 7.5 验证现有 `POST /transactions/parse` 行为兼容

## 8. 安全与文档

- [x] 8.1 编写 `docs/guides/deepseek-byok-setup.md` BYOK 教程
- [x] 8.2 更新 `backend/COMMENTS.md` 增补 AI/LangChain 注释规范
- [x] 8.3 更新 `README.md` AI 模型配置章节（对齐 BYOK 与 Chroma）
- [x] 8.4 日志脱敏：禁止打印 API Key 明文

## 9. 前端

- [x] 9.1 `frontend/src/api/index.ts` 新增 aiApi（chat、credentials、budget-suggestions）
- [x] 9.2 创建 `AiAssistantView.vue`（会话列表 + 聊天气泡 + SSE）
- [x] 9.3 创建 `AiQuickAsk.vue` 可复用组件
- [x] 9.4 `MainLayout.vue` + `router/index.ts` 新增 AI 助手 Tab（`/ai`）
- [x] 9.5 `ProfileView.vue` 模型选择 + DeepSeek Key + 教程链接
- [x] 9.6 `ReportView.vue` 展示 LLM narrative + 嵌入 AiQuickAsk
- [x] 9.7 `BudgetView.vue` AI 建议卡片 + 采纳按钮
- [x] 9.8 `HomeView.vue` 嵌入 AiQuickAsk 快捷入口

## 10. 验证

- [x] 10.1 无 Key 时 parse 降级关键词规则可用
- [x] 10.2 配置 ZHIPU_API_KEY 后 chat 可调用 SQL Tool 回答聚合问题
- [x] 10.3 RAG 语义查账 + SQL 二次验证流程可用
- [x] 10.4 DeepSeek BYOK 保存/清除/掩码 status 正确
- [x] 10.5 预算建议生成与一键 adopt 写入 budgets
- [x] 10.6 Chroma 不可用时 chat 降级 SQL-only 不 500
- [x] 10.7 `npm run build` backend + frontend 无 TS 错误
- [x] 10.8 Prisma 与 schema.sql、SCHEMA.md 三处一致
