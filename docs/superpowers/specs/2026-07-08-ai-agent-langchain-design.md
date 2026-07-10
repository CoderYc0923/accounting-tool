# AI Agent（LangChain + RAG）— 设计文档

> 日期：2026-07-08  
> 变更：`ai-agent-langchain-rag`  
> 状态：已批准，待实现

## 背景

AI 智能记账应用需将现有单体 `aiService.ts` 升级为标准 Agent 架构，并以 LangChain.js 实现完整学习链路：ChatModel 接入 → Prompt/Chain → Structured Output → Tool Calling → RAG → Memory → AgentExecutor。同时扩展对话助手、LLM 报告文案、BYOK 多模型（DeepSeek）、智能预算建议。

## 需求共识

| 维度 | 决策 |
|------|------|
| 框架 | LangChain.js（`langchain` + `@langchain/core` + `@langchain/openai`） |
| 范围 | 架构重构 + 能力增强 |
| 新能力 | 对话助手、LLM 报告文案、多模型 BYOK、智能预算建议 |
| 聊天 UX | 独立「AI 助手」Tab + 各页 `AiQuickAsk` 嵌入式入口 |
| 模型 | 平台智谱 GLM-4-Flash；用户可选 DeepSeek（BYOK，用户自担费用） |
| RAG | 三 Collection：用户交易、财务知识库、报告摘要 |
| 预算建议 | 文字建议 + 可选一键采纳写入 budgets |
| 不做 | 语音/图片记账（本期） |

## 约束

| 项 | 值 |
|----|-----|
| 后端 | TypeScript + Express + Prisma/MySQL（不变） |
| 前端 | Vue 3 + Vant + Tailwind（不变） |
| 向量库 | Chroma（Docker 侧车，持久化 volume） |
| Embedding | 智谱 embedding-2（平台 Key） |
| 密钥 | AES-256-GCM + `AI_KEY_ENCRYPTION_SECRET` |
| 注释 | 简体中文，遵循 `backend/COMMENTS.md` |

## 整体架构

```
backend/src/ai/
├── langchain/
│   ├── models/modelFactory.ts       # 智谱平台 / DeepSeek BYOK
│   ├── tools/                       # DynamicStructuredTool（SQL）
│   ├── agents/                      # parse / chat / report / budget
│   ├── memory/prismaMessageHistory.ts
│   ├── prompts/                     # ChatPromptTemplate
│   └── rag/                         # Loader → Splitter → Embedding → Chroma
│       ├── loaders/
│       ├── embeddings.ts
│       ├── vectorStore.ts
│       └── retrievers.ts
├── keyVault.ts
├── orchestrator.ts
└── index.ts

backend/src/routes/ai.ts
backend/src/services/aiService.ts    # 薄门面，兼容旧调用方
```

### Agent 分工

| Agent/Chain | LangChain 模式 | 输入 | 输出 |
|-------------|---------------|------|------|
| parseAgent | Chain + StructuredOutputParser | 用户文本 | `{ amount, categoryName, type, note }` |
| chatAgent | ToolCallingAgent + AgentExecutor + Memory | 用户消息 + sessionId | 自然语言回复（可调 SQL Tool + RAG Tool） |
| reportAgent | Chain | SQL 统计数据 | LLM 解读文案 + 写入 report_summaries |
| budgetAgent | Chain + StructuredOutputParser | 历史消费 + 当前预算 | 建议 JSON（含可选采纳项） |

### 完整 Agent 链路

```mermaid
flowchart LR
  Q[用户问题] --> O[Orchestrator]
  O --> A[Chat AgentExecutor]
  A --> M[PrismaChatMessageHistory]
  A --> T[SQL Tools]
  A --> R[RAG Retriever Tools]
  T --> DB[(MySQL)]
  R --> VS[(Chroma)]
  VS --> E[Embedding API]
  A --> L[ChatModel]
```

## RAG 设计

### 三个 Collection

| Collection | 来源 | 更新 | 用途 |
|------------|------|------|------|
| `user_transactions` | 交易 note + 类目 + 金额 + 日期 | 账单 CRUD 增量 | 语义查账（「上次三亚花了多少」） |
| `financial_knowledge` | `docs/ai-knowledge/*.md` | 部署全量 | 理财/预算通用知识 |
| `user_reports` | AI 报告摘要 | 报告生成后 | 跨会话引用历史分析 |

### 索引 Pipeline

```
Document → RecursiveCharacterTextSplitter(500/50) → Embedding → Chroma
metadata: { userId, type, transactionId?, date? }
```

检索 MUST 按 `userId` metadata 过滤，防止跨用户数据泄露。

### Tool vs RAG 分工（System Prompt 约束）

- **聚合统计**（总额、排名、平均）→ SQL Tool（必须）
- **语义回忆**（模糊描述、类似消费）→ RAG Retriever Tool
- **通用理财建议** → financial_knowledge RAG
- RAG 检索到的金额条目 MUST 经 SQL Tool 二次汇总，禁止 LLM 直接编造数字

## 模型路由

```
ai_model_primary = 'glm-4-flash' | 'deepseek-chat'
  ├─ glm-4-flash     → 服务端 ZHIPU_API_KEY
  └─ deepseek-chat   → user_llm_credentials 解密
         ├─ 有 Key   → DeepSeek API（用户费用）
         └─ 无 Key   → 返回教程引导 + 可选降级智谱
```

降级链：DeepSeek 失败 → 智谱 → 规则引擎（仅 parse/简单统计）。

## 数据库变更

```sql
user_llm_credentials (
  id, user_id, provider ENUM('deepseek'),
  encrypted_key, key_hint, created_at, updated_at,
  UNIQUE(user_id, provider)
)

ai_chat_sessions (
  id, user_id, title, context_type ENUM('general','report','budget'),
  created_at, updated_at
)

ai_chat_messages (
  id, session_id, role ENUM('user','assistant','system','tool'),
  content, tool_calls JSON, created_at
)

ai_report_summaries (
  id, user_id, period, summary_text, report_json, created_at
)
```

同步：`database/schema.sql`、`database/SCHEMA.md`、`backend/prisma/schema.prisma`、`database/migrations/`。

## API

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/ai/chat` | 会话对话，支持 SSE 流式 |
| POST | `/api/ai/chat/quick` | 嵌入式单次问答 |
| GET | `/api/ai/chat/sessions` | 会话列表 |
| GET | `/api/ai/chat/sessions/:id/messages` | 历史消息 |
| DELETE | `/api/ai/chat/sessions/:id` | 删除会话 |
| PUT | `/api/ai/credentials/deepseek` | 保存 BYOK Key |
| DELETE | `/api/ai/credentials/deepseek` | 清除 Key |
| GET | `/api/ai/credentials/status` | Key 配置状态（掩码） |
| POST | `/api/ai/budget-suggestions` | 生成预算建议 |
| POST | `/api/ai/budget-suggestions/apply` | 一键采纳 |
| POST | `/api/ai/reindex` | 手动 reindex 用户交易 |

兼容改造（内部走 orchestrator）：

- `POST /api/transactions/parse` → parseAgent
- `GET /api/reports/ai-report` → SQL + reportAgent + RAG 索引

## 前端

| 组件/页面 | 说明 |
|-----------|------|
| `AiAssistantView.vue` | 新 Tab：会话列表 + 聊天气泡 + 流式 |
| `AiQuickAsk.vue` | 嵌入 HomeView / ReportView / BudgetView |
| `ProfileView` | 模型选择 + DeepSeek Key + 教程链接 |
| `ReportView` | LLM 报告解读段落 |
| `BudgetView` | AI 建议卡片 + 采纳按钮 |
| `MainLayout` | Tab 栏新增「AI 助手」 |

## 错误处理与降级

| 故障 | 行为 |
|------|------|
| DeepSeek 无 Key | 提示 + 教程链接；可选回退智谱 |
| 智谱不可用 | parse 降级关键词规则；对话返回 SQL-only 模板 |
| Chroma 不可用 | 跳过 RAG，仅 SQL Tools；回复注明语义检索不可用 |
| Embedding 失败 | 跳过 RAG，不阻断主流程 |

## 文档与教程

- `docs/guides/deepseek-byok-setup.md`：注册、创建 Key、App 配置、计费说明、FAQ
- `docs/ai-knowledge/*.md`：RAG 财务知识库初始内容
- ProfileView 内链教程

## 注释规范（AI 模块）

每个 LangChain 文件顶部：

```typescript
/**
 * [模块名] — LangChain [组件类型]
 * 职责：...
 * Agent 链路位置：Orchestrator → ChatAgent → 本模块
 * 学习要点：...
 */
```

## 学习链路清单

1. ChatModel 接入（智谱 + DeepSeek BYOK）
2. Prompt Template + Chain（parse / report / budget）
3. Structured Output（Zod Parser）
4. Tool Calling（SQL Tools）
5. RAG Pipeline（Loader → Splitter → Embedding → VectorStore → RetrieverTool）
6. Memory（Prisma ChatMessageHistory）
7. AgentExecutor（多 Tool + RAG + Memory）
8. 降级与可观测性（日志、rate limit）

## 内存与部署（2G 服务器）

| 组件 | 建议上限 |
|------|----------|
| Chroma | 256M |
| Backend（含 LangChain） | 512M |

Chroma 与 MySQL 分 volume 持久化；生产 env 见 `.env.production.example`。
