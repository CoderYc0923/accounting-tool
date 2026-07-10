## Context

当前 `backend/src/services/aiService.ts` 单体实现：仅 `parseTransactionText` 调用智谱 API；`analyzeBudgetRisk` 与 `generateConsumptionReport` 为 SQL + 模板，无 LangChain 分层。用户表已有 `ai_model_primary` 但未接入。README 承诺多模型但未实现 BYOK。

目标：以 LangChain.js 建立标准 Agent 架构，覆盖 Tool + RAG + Memory + AgentExecutor 完整链路，并扩展对话、报告文案、DeepSeek BYOK、预算建议。

## Goals / Non-Goals

**Goals:**

- LangChain 分层目录 `backend/src/ai/`，4 个 Agent/Chain，详细中文注释
- Chroma RAG 三 Collection + 增量索引
- 对话会话持久化 + 独立 Tab + 嵌入式快捷问答
- 平台智谱 + 用户 DeepSeek BYOK（AES 加密）
- LLM 报告文案 + 预算建议（可选一键采纳）
- 兼容现有 `/transactions/parse`、`/reports/ai-report` 调用方

**Non-Goals:**

- 语音/图片/OCR 记账
- 豆包、Agnes 等除 DeepSeek 外的 BYOK（可后续扩展 provider enum）
- Redis 缓存、多 Agent 协作编排（LangGraph 级复杂度）
- 流式输出以外的 WebSocket 实时通道

## Decisions

### 1. LangChain.js 作为 Agent 框架

**选择**：`langchain` + `@langchain/core` + `@langchain/openai`（OpenAI 兼容端点接入智谱/DeepSeek）

**备选**：自研轻量 Provider（方案 A）— 学习价值低，放弃

**备选**：LangGraph 多 Agent 图 — 当前场景单 Agent 足够，YAGNI

### 2. 模型接入：平台智谱 + BYOK DeepSeek

**选择**：`modelFactory.ts` 读取 `users.ai_model_primary` + `user_llm_credentials`；智谱用 `ZHIPU_API_KEY`，DeepSeek 用用户 Key

**路由**：DeepSeek 无 Key → 400 + 教程链接；可选 query 参数 `fallback=platform` 降级智谱

### 3. RAG：Chroma + 智谱 Embedding

**选择**：Docker 侧车 Chroma；`@langchain/community` Chroma 集成；Embedding 用智谱 `embedding-2`（平台 Key，避免 BYOK 用户无 embedding 能力）

**备选**：MySQL 全文检索 — 无语义能力，不满足 RAG 学习目标

**Collection 隔离**：所有向量文档 metadata 含 `userId`；Retriever 强制 filter

### 4. Tool vs RAG 协作

**选择**：Chat Agent 同时注册 SQL Tools（`DynamicStructuredTool`）与 RAG Retriever Tools（`createRetrieverTool`）；System Prompt 规定聚合必须走 SQL

### 5. Memory：Prisma 持久化

**选择**：实现 `BaseChatMessageHistory`，读写 `ai_chat_messages`；`BufferWindowMemory` k=20 控制 token

**备选**：纯内存 — 无法支持独立聊天页历史

### 6. 密钥存储

**选择**：AES-256-GCM，`AI_KEY_ENCRYPTION_SECRET`（≥32 字符，生产缺失拒绝启动）；API 只返回 `key_hint`（如 `sk-***abc`）

### 7. 前端 Tab 布局

**选择**：底部 Tab 新增「AI 助手」（🤖），路由 `/ai`；记账 ➕ 保持居中 highlight

### 8. 兼容层

**选择**：保留 `aiService.ts` 导出同名函数，内部委托 `orchestrator`；routes 逐步迁移到 `routes/ai.ts`

## 文件路径

| 区域 | 路径 |
|------|------|
| AI 核心 | `backend/src/ai/langchain/{models,tools,agents,memory,prompts,rag}/` |
| 编排 | `backend/src/ai/orchestrator.ts`, `keyVault.ts`, `index.ts` |
| 路由 | `backend/src/routes/ai.ts` |
| 门面 | `backend/src/services/aiService.ts` |
| Schemas | `backend/src/schemas/ai.ts` |
| 前端页面 | `frontend/src/views/AiAssistantView.vue` |
| 前端组件 | `frontend/src/components/AiQuickAsk.vue` |
| 知识库 | `docs/ai-knowledge/*.md` |
| 教程 | `docs/guides/deepseek-byok-setup.md` |
| 部署 | `docker-compose.prod.yml` chromadb 服务 |

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 2G 服务器内存不足 | Chroma 256M 上限；embedding 批量限速；可选 dev 环境 in-memory fallback |
| LLM 幻觉金额 | System Prompt + RAG 结果必须 SQL 二次验证 |
| BYOK Key 泄露 | AES 加密 + 日志脱敏 + 禁止返回明文 Key |
| LangChain 版本升级 API 变动 | 锁定 minor 版本；封装 modelFactory 隔离 |
| Chroma 单点 | 故障降级为 SQL-only；`/api/ai/reindex` 修复索引 |
| Agent 延迟高 | parse/report 用 Flash 模型；chat 限流 20/min/user |

## Migration Plan

1. 新增 DB 表 migration + Prisma sync
2. 部署 Chroma 容器，配置 env
3. 发布 backend（新路由 + aiService 门面）
4. 运行 knowledge 全量索引脚本
5. 现有用户交易 backfill reindex（后台脚本或 lazy on first chat）
6. 发布 frontend 新 Tab
7. 回滚：关闭 AI 路由；Chroma volume 保留；旧 aiService 逻辑可在门面内 fallback

## Open Questions

- 无（设计已确认）
