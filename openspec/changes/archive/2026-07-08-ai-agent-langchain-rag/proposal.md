## Why

当前 AI 能力集中在单体 `aiService.ts`：仅文本解析调用智谱 LLM，预算风险与消费报告实为 SQL + 模板，缺少标准 Agent 架构。用户希望以 **LangChain.js** 重构并扩展对话助手、LLM 报告文案、BYOK 多模型与智能预算建议，同时引入 **RAG** 形成完整 Agent 开发学习链路（Tool + RAG + Memory + Chain/Agent）。

## What Changes

- 引入 LangChain.js 分层：`modelFactory`、SQL Tools、RAG Retriever Tools、4 个 Agent/Chain（parse / chat / report / budget）
- 新增 Chroma 向量库（Docker 侧车）及三 Collection：用户交易、财务知识库、报告摘要
- 新增 AI 对话 API：独立会话 + 嵌入式快捷问答，Prisma 持久化 Memory
- 平台提供智谱 GLM-4-Flash；用户 BYOK DeepSeek API Key（加密存储 + 接入教程）
- LLM 生成消费报告解读文案；智能预算建议（文字 + 可选一键采纳）
- 新增前端「AI 助手」Tab、`AiQuickAsk` 嵌入式组件、Profile 模型/Key 配置
- `aiService.ts` 保留为薄门面，兼容现有 `/transactions/parse` 与 `/reports/ai-report`
- 新增数据库表：`user_llm_credentials`、`ai_chat_sessions`、`ai_chat_messages`、`ai_report_summaries`

## Capabilities

### New Capabilities

- `ai-agent-platform`: LangChain Agent/Chain 编排、SQL Tools、模型工厂、降级链、现有解析/报告改造
- `ai-rag-retrieval`: 文档加载、切分、Embedding、Chroma 存储、Retriever Tool、交易增量索引
- `ai-chat-assistant`: 对话会话 API、Memory、流式输出、独立聊天页与快捷问答前端
- `ai-model-byok`: 用户 DeepSeek Key 加密存取、模型选择路由、接入教程文档
- `ai-budget-suggestions`: AI 预算分析与建议 JSON、一键采纳写入 budgets

### Modified Capabilities

- `database-schema-documentation`: 新增 4 张 AI 相关表及索引说明
- `production-deployment`: docker-compose 增加 Chroma 服务与环境变量
- `production-security`: BYOK 密钥加密、AI 路由独立限流、向量检索 userId 隔离
- `frontend-mobile-ui`: 底部 Tab 新增 AI 助手入口及相关页面组件
- `backend-code-documentation`: AI/LangChain 模块注释规范

## Impact

- **backend/**: 新增 `src/ai/` 目录树、`routes/ai.ts`；重构 `services/aiService.ts`；`package.json` 增加 langchain 依赖；`index.ts` 挂载新路由
- **frontend/**: 新增 `AiAssistantView.vue`、`AiQuickAsk.vue`；修改 `ProfileView`、`ReportView`、`BudgetView`、`MainLayout`、router、api
- **database/**: `schema.sql`、`migrations/`、`SCHEMA.md`、Prisma schema 同步
- **docs/**: `docs/guides/deepseek-byok-setup.md`、`docs/ai-knowledge/` 静态知识库、`docs/superpowers/specs/2026-07-08-ai-agent-langchain-design.md`
- **deploy/**: `docker-compose.prod.yml` 增加 chromadb 服务；`.env.production.example` 增加 `CHROMA_URL`、`AI_KEY_ENCRYPTION_SECRET`
