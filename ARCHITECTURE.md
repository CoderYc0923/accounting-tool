# AI 智能记账 — 开发者架构说明

> 面向开发者的全栈设计总览。字段级数据库说明见 [database/SCHEMA.md](database/SCHEMA.md)，本地启动见 [README.md](README.md)。

**阅读建议：** 先看 §2 全局架构图，再按需深入 §7 AI 子系统（含 Agent Kernel 与 Parse Pipeline）。

---

## 1. 产品是什么

轻量化 **移动端 H5 记账应用**：用户记录收支、设预算、看报表，并通过 **AI 助手** 用自然语言记账、查账、设预算、要报告。

| 能力 | 说明 |
|------|------|
| 账号体系 | 注册/登录（RSA 加密传输密码 + bcrypt 存储） |
| 记账 | 手动录入、AI 解析页确认、或 AI 助手对话落库 |
| 类目 | 系统预设 + 用户自定义二级树 |
| 预算 | 总预算（跨月）+ 当月类目预算 |
| 报表/图表 | 按月统计、类目占比、趋势、AI 消费报告 |
| 家庭 | 邀请码加入，共享家庭账单 scope |
| AI 助手 | 多轮对话、**确定性记账/查账**、预算/类目/删改、可选 RAG |
| BYOK | 用户可配置 DeepSeek Key，平台智谱降级 |

---

## 2. 全局架构一览

```mermaid
flowchart TB
  subgraph Client["前端 Vue 3 H5"]
    Views[views/ 页面]
    API[api/index.ts]
    Store[Pinia stores]
    Views --> API --> Store
  end

  subgraph Backend["后端 Express"]
    Routes[routes/ REST API]
    Services[services/ 业务层]
    Orch[ai/orchestrator.ts]
    Kernel[ai/kernel/ Agent Kernel]
    LC[ai/langchain/ Agents & Tools]
    Parse[ai/parse/ Parse Pipeline]
    Routes --> Services
    Routes --> Orch
    Orch -->|AI_USE_KERNEL=true 默认| Kernel
    Orch -->|降级| LC
    Kernel --> Parse
    Kernel --> Services
    LC --> Parse
    LC --> Services
  end

  subgraph Data["数据与外部服务"]
    MySQL[(MySQL)]
    Chroma[(Chroma 可选)]
    LLM[智谱 / DeepSeek BYOK]
  end

  Client -->|/api JWT| Routes
  Services --> MySQL
  Kernel --> MySQL
  LC --> MySQL
  LC --> Chroma
  LC --> LLM
  Kernel -.->|general 路径| LC
```

**核心设计原则：**

| 原则 | 含义 |
|------|------|
| **确定性优先** | 高置信记账、查账由 Kernel Executor 直接执行，不依赖 LLM 是否调 Tool |
| **Gate 统一写操作** | 缺字段追问、歧义 preview、删改必确认 |
| **Parse 单一真相** | 所有落账路径复用同一套 Parse Pipeline（日期/金额/类目） |
| **LangChain 降级** | 复杂闲聊、未覆盖口语走 `chatAgent`；`AI_USE_KERNEL=false` 可整路回退 |

---

## 3. 核心用户旅程

### 3.1 手动记账

1. 用户在 **记一笔** 页选择类目、金额、日期  
2. `POST /api/transactions` → `transactionService` → Prisma 写入 `transactions`  
3. 若 Chroma 可用 → 异步 RAG 索引  
4. 首页/图表读聚合 API 刷新  

### 3.2 AI 文本解析（确认后落库）

1. 用户输入「今天午饭 25 元」  
2. `POST /api/transactions/parse` → **parseAgent**（Parse Pipeline + LLM 兜底）  
3. 返回 `{ amount, categoryName, type, transactionDate, ... }` 供前端确认  
4. 用户确认后 `POST /api/transactions` 写入  

**要点：** 日期与餐次由服务端 `temporalContext` 推断，不交给 LLM 猜。

### 3.3 AI 助手对话（Memory Pipeline + Agent Kernel）

```mermaid
sequenceDiagram
  participant U as 用户
  participant API as POST /api/ai/chat
  participant O as orchestrator
  participant P as pipeline.runChatTurn
  participant M as Memory
  participant R as IntentRouter
  participant E as Executor
  participant DB as MySQL

  U->>API: 发送消息
  API->>O: orchestrateChat
  O->>P: runChatTurn (AI_USE_PIPELINE 默认)
  P->>DB: load context_json + 近20条消息
  P->>M: resolveMemory → ResolvedContext
  alt 指代歧义/主题过期
    M-->>P: isAmbiguous
    P-->>U: 场景化澄清（非 slot_fill 金额）
  else 正常路由
    P->>R: routeIntentWithContext
    alt spending_detail 跟进
      R-->>P: spending_detail
      P->>E: spendingDetailExecutor → SQL 明细
    else 记账/查账/预算等
      P->>E: kernelBridge → Kernel Executor
    else general
      P->>E: chatAgentAdapter
    end
    P->>DB: persist messages + lastTopic + rollingSummary
    P-->>U: reply + actionResults
  end
```

1. 用户打开 **AI 助手** Tab，`POST /api/ai/chat`（或嵌入页 `POST /api/ai/chat/quick`，不继承 `lastTopic`）  
2. **Memory 阶段** 先于 Intent：解析 `lastTopic`、指代跟进、`TOPIC_TTL`（默认 45 分钟）、近 20 条原文  
3. **IntentRouter** 消费 `ResolvedContext`：明细跟进 → `spending_detail`（不再误判 `record`）  
4. **Execute** 经 `kernelBridge` 委托 Kernel Executor，或 `spendingDetailExecutor` / `chatAgentAdapter`  
5. **Persist** 写回 `context_json.lastTopic`；超 20 条消息异步滚入 `rollingSummary`  
6. 响应含 `reply`、`actionResults`、`ragAvailable`、`sessionId`  

**典型多轮：**「本月具体消费分析」→ `lastTopic` 写入 →「其中午餐罗列明细」→ 返回午餐 SQL 明细列表。  

### 3.4 预算

| 存储 | 含义 | 跨月 |
|------|------|------|
| `users.monthly_budget` | 默认**总**预算 | ✅ 持续直到再改 |
| `budgets` + `category_id=NULL` | 某月总预算快照 | ❌ 仅该月 |
| `budgets` + `category_id` | 某月类目预算 | ❌ 不自动延续 |

详见 [database/SCHEMA.md — 预算语义](database/SCHEMA.md)。

---

## 4. 系统部署拓扑

### 4.1 本地混合开发（默认）

```mermaid
flowchart LR
  Browser[浏览器 :5173] --> Vite[Vite Dev]
  Vite -->|"/api 代理"| Express[Express :3000]
  Express --> MySQL[(MySQL :3307 Docker)]
  Express --> Chroma[(Chroma :8000 可选)]
  Express --> Zhipu[智谱 API]
```

| 组件 | 运行位置 | 启动命令 |
|------|----------|----------|
| MySQL | Docker | `npm run db:up` |
| Chroma | Docker（RAG 需要） | `npm run chroma:up` |
| Backend | 宿主机 | `npm run dev:backend` |
| Frontend | 宿主机 | `npm run dev:frontend` |

**常用诊断：** `npm run chroma:check` · `npm run db:migrate`（执行 `database/migrations/`）

### 4.2 生产 Docker Compose

见 [docker-compose.prod.yml](docker-compose.prod.yml)：`db` + `chromadb` + `backend` + `frontend` + `nginx`（[deploy/nginx/](deploy/nginx/) + [deploy/certbot/](deploy/certbot/)）。

---

## 5. 前端架构

**技术栈：** Vue 3 + TypeScript + Vite + Pinia + Tailwind CSS + Vant 4

```
frontend/src/
├── api/index.ts              # axios 封装：auth / transaction / ai 等域 API
├── router/index.ts           # 路由与登录守卫
├── stores/
│   ├── user.ts               # token、profile、主题、隐私锁
│   └── theme.ts
├── views/                    # 页面（见下表）
├── components/               # BudgetProgress、AiQuickAsk、ByokProviderCard…
├── composables/              # useDashboardCache、useActionResultsFeedback…
├── layouts/MainLayout.vue    # TabBar 壳
└── styles/                   # index.css、vant-theme.css
```

### 5.1 主要路由

| 路径 | 页面 | 说明 |
|------|------|------|
| `/login` | LoginView | 登录/注册 |
| `/` | HomeView | 首页概览 |
| `/add` | AddTransactionView | 记一笔 |
| `/transactions` | TransactionsView | 账单列表 |
| `/ai` | AiAssistantView | AI 多轮对话（含 preview 确认/取消） |
| `/budget` | BudgetView | 预算管理 |
| `/report` | ReportView | AI 消费报告 |
| `/charts` | ChartsView | 图表 |
| `/family` | FamilyView | 家庭群组 |
| `/profile` | ProfileView | 个人设置 |
| `/profile/ai-settings` | AiSettingsView | AI 模型 / BYOK 配置 |

### 5.2 前后端通信

- 开发环境 Vite 将 `/api` 代理到 `http://localhost:3000`  
- Token 存 `localStorage`，请求头 `Authorization: Bearer <jwt>`  
- AI 对话超时 **45s**（`aiApi.chat`）  
- 写操作成功 → `actionResults` → Toast + `useDashboardCache` 失效首页缓存  

---

## 6. 后端架构

**技术栈：** Node.js 20+ · Express · TypeScript · Prisma（MariaDB driver）· LangChain · Zod

```
backend/src/
├── index.ts                    # Express 入口、中间件、路由挂载
├── routes/                     # REST API（8 个业务域）
│   ├── auth.ts                 # 注册登录、RSA、profile、隐私锁
│   ├── transactions.ts         # 账单 CRUD、parse、软删除
│   ├── categories.ts
│   ├── budgets.ts
│   ├── families.ts
│   ├── reports.ts              # 统计、图表、AI 报告、备份
│   └── ai.ts                   # chat、sessions、BYOK、reindex、budget-suggestions
├── services/                   # 业务服务层
│   ├── transactionService.ts
│   ├── budgetService.ts
│   ├── categoryService.ts
│   ├── familyService.ts
│   ├── passwordCryptoService.ts
│   ├── aiService.ts            # AI 薄门面 → orchestrator
│   ├── consumptionReportData.ts
│   └── backupService.ts
├── schemas/                    # Zod 请求校验
├── middleware/
│   ├── auth.ts                 # JWT、errorHandler
│   ├── security.ts             # Helmet、CORS、分级限流
│   └── requestLogger.ts
├── config/                     # env、db、categories、byokProviders
├── scripts/                    # initDb、migrateDb、chroma、RSA 密钥
└── ai/
    ├── orchestrator.ts         # parse / chat / report / budget 统一入口
    ├── pipeline/               # Memory Context Pipeline（见 §8.1.1）
    │   ├── index.ts            # runChatTurn 编排入口
    │   ├── memory/             # ResolvedContext、lastTopic、rollingSummary
    │   ├── intent/             # routeIntentWithContext、spending_detail
    │   ├── execute/            # kernelBridge、spendingDetailExecutor、chatAgentAdapter
    │   ├── output/             # clarify 澄清
    │   ├── persist/            # messages + lastTopic 写回
    │   ├── prompts/            # 澄清话术模板
    │   └── llm/                # 可选 contextParseAdapter
    ├── kernel/                 # Agent Kernel Executor/Gate（见 §8.2）
    ├── parse/                  # Parse Pipeline（见 §7.3）
    ├── langchain/              # Agents、Tools、RAG、Memory
    ├── ragIndexer.ts
    └── keyVault.ts             # BYOK Key 加解密
```

### 6.1 中间件与限流

```
requestLogger → helmet → cors → globalRateLimiter → json
  → /api/auth  (+ authLimiter)
  → /api/ai    (+ aiRateLimiter)
  → 各业务路由
  → errorHandler（必须最后）
```

### 6.2 API 域一览

| 前缀 | 职责 |
|------|------|
| `/api/auth` | 注册、登录、RSA 公钥、profile（含 `ai_always_confirm_record`） |
| `/api/transactions` | 账单 CRUD、AI 解析、软删除恢复 |
| `/api/categories` | 类目树 CRUD、学习规则 |
| `/api/budgets` | 总预算、类目预算、进度 |
| `/api/families` | 家庭创建、加入、成员 |
| `/api/reports` | dashboard、图表、AI 报告、风险、备份 |
| `/api/ai` | `chat`（含 SSE）、`chat/quick`、sessions、BYOK credentials、reindex、budget-suggestions |

### 6.3 认证流程

```mermaid
sequenceDiagram
  participant F as 前端
  participant A as /api/auth
  participant DB as MySQL

  F->>A: GET /public-key
  A-->>F: RSA 公钥
  F->>F: RSA-OAEP 加密密码
  F->>A: POST /login { encryptedPassword }
  A->>A: 解密 → bcrypt 校验
  A->>A: jwt.sign(30d)
  A-->>F: { token, user }
```

明文 password 字段一律拒绝；401 时前端清 token 并重定向 `/login`。

---

## 7. 数据库设计

**引擎：** MySQL 8.x，库名 `accounting_tool`  
**DDL：** [database/schema.sql](database/schema.sql)  
**迁移：** [database/migrations/](database/migrations/)（`npm run db:migrate`）  
**ORM：** [backend/prisma/schema.prisma](backend/prisma/schema.prisma)（须与 DDL 同步）

### 7.1 表分组

```mermaid
erDiagram
  users ||--o{ transactions : records
  users ||--o{ categories : custom
  users ||--o{ budgets : sets
  users ||--o{ ai_chat_sessions : chats
  ai_chat_sessions ||--o{ ai_chat_messages : messages
  categories ||--o{ transactions : classifies
  families ||--o{ family_members : has
```

| 分组 | 表 | 职责 |
|------|-----|------|
| **核心** | `users`, `transactions`, `categories` | 用户、收支、分类 |
| **预算** | `budgets`, `users.monthly_budget` | 月预算与默认总预算 |
| **协作** | `families`, `family_members` | 家庭多人记账 |
| **AI 对话** | `ai_chat_sessions`, `ai_chat_messages` | 会话、消息历史 |
| **AI 增强** | `ai_learning_rules`, `ai_report_summaries`, `user_llm_credentials` | 规则、报告摘要、BYOK |
| **其他** | `backups` | 用户数据 JSON 备份 |

### 7.2 AI 会话相关字段（易忽略）

| 表.字段 | 说明 |
|---------|------|
| `ai_chat_sessions.context_json` | Kernel 跨轮状态：`pending` preview、`slotFill` 槽位 |
| `ai_chat_messages` | LangChain Memory 持久化（user/assistant/system/tool） |
| `users.ai_always_confirm_record` | 用户偏好：记账一律 preview 再确认 |
| `users.ai_model_primary` | 首选模型（`glm-4-flash` / `deepseek-chat`） |

### 7.3 核心表：`transactions`

单笔收支的**事实来源**，AI 查账、报表、RAG 均基于此。

| 字段 | 说明 |
|------|------|
| `user_id` | 数据隔离边界 |
| `category_id` | 类目 FK（尽量二级叶子） |
| `amount`, `type` | 金额；`expense` / `income` |
| `transaction_date` | 业务日期（查账按此聚合） |
| `deleted_at` | 软删除 |
| `family_id`, `scope` | 家庭共享 |

---

## 8. AI 子系统

入口：`backend/src/ai/orchestrator.ts`（路由与 `aiService` 均委托于此）

### 8.1 双轨架构：Kernel + LangChain

```mermaid
flowchart TB
  subgraph Entry["orchestrator.orchestrateChat"]
    Flag{AI_USE_KERNEL?}
    Pipe{AI_USE_PIPELINE?}
    Flag -->|false| ChatAgent[runChatAgent]
    Flag -->|true| Pipe
    Pipe -->|true 默认| Pipeline[pipeline.runChatTurn]
    Pipe -->|false| Legacy[legacyChatTurn]
  end

  subgraph PipelinePath["Memory Context Pipeline"]
    Mem[memory/ ResolvedContext]
    Int[intent/ routeIntentWithContext]
    Exe[execute/ registry + adapters]
    Out[output/ compose + clarify]
    Per[persist/ lastTopic + summary]
    Mem --> Int --> Exe --> Out --> Per
  end

  subgraph KernelPath["Agent Kernel（Execute 插件）"]
    Router[IntentRouter]
    Rec[RecordExecutor]
    Qry[QueryExecutor]
    Det[spendingDetailExecutor]
    Bud[BudgetExecutor]
    Cat[CategoryExecutor]
    Des[DestructiveExecutor]
    Conf[ConfirmExecutor]
    Gen[chatAgentAdapter]
    Gate[WriteActionGate]
    Comp[ResponseComposer]
    State[ConversationState]

    Router --> Rec & Qry & Bud & Cat & Des & Conf
    Rec --> Gate
    Int --> Router
    Exe --> Rec & Qry & Det & Bud & Cat & Des & Conf & Gen
    Gen --> ChatAgent
    Rec & Qry & Det & Bud --> Comp
    State --> Mem
  end

  subgraph Shared["共享能力"]
    Parse[Parse Pipeline]
    SQL[SQL Tools / Services]
    RAG[RAG Tools 可选]
  end

  Pipeline --> Mem
  Rec --> Parse
  Qry & Det --> SQL
  ChatAgent --> Parse
  ChatAgent --> SQL
  ChatAgent --> RAG
```

| 路径 | 何时走 | LLM 角色 |
|------|--------|----------|
| **Pipeline 主路径** | `AI_USE_KERNEL=true` 且 `AI_USE_PIPELINE=true`（默认） | Memory 规则为主；general 才走 Agent |
| **Kernel 确定性** | 记账、查账、明细、预算、类目、删改、确认 | 不决定是否落库 |
| **chatAgent 降级** | `general` 低置信，或 `AI_USE_KERNEL=false` | 完整 Tool Agent + RAG |
| **Legacy 回退** | `AI_USE_PIPELINE=false` | 旧 `legacyChatTurn`（无 Memory 前置） |

### 8.1.1 Memory Context Pipeline（`ai/pipeline/`）

默认 `AI_USE_PIPELINE=true` 时，`orchestrator` → `pipeline.runChatTurn()`：

```
用户输入
  → memory/     ResolvedContext（lastTopic + 近20条 + rollingSummary）
  → planner/    buildExecutionPlan（规则切分 → 逐段路由 → LLM 兜底）
  → execute/    executePlan 非阻塞顺序执行（Preview 策略 A）
  → output/     composePlanReply + clarify
  → persist/    messages + lastTopic + 异步摘要
```

| 阶段 | 目录 | 职责 |
|------|------|------|
| **Memory** | `memory/` | `resolveMemory()`：lastTopic、指代、TOPIC_TTL、历史重建 |
| **Planner** | `planner/` | `segmentMessage` + `buildExecutionPlan` + `executePlan`（多意图主路径） |
| **Intent** | `intent/` | `spendingDetailDetector`；包装 `intentRouter` |
| **Execute** | `execute/` | `kernelBridge` 委托 Kernel；`spendingDetailExecutor`；`chatAgentAdapter` |
| **Output** | `output/` | 模板回复 + 场景化澄清 |
| **Persist** | `persist/` | 消息持久化、`topicTracker` 写回 lastTopic |
| **Prompts** | `prompts/` | 澄清话术模板 |
| **LLM** | `llm/` | 可选 `contextParseAdapter`（`AI_CONTEXT_PARSE_LLM`） |

**多意图：** 逗号/连接词切分后逐段路由，不再要求 `general+low` 才拆句。高置信写操作先落库；仅最后一笔 preview 挂 `pending`（`AI_USE_MULTI_PLAN`，默认 true）。

**`ResolvedContext` 关键字段：** `lastTopic`、`isFollowUp`、`isAmbiguous`、`topicExpired`、`inheritedPeriod`、`inheritedCategory`、`recentMessages`、`rollingSummary`。

**`context_json` 扩展：** `lastTopic`（intent/relativePeriod/category/updatedAt）、`rollingSummary`、`rollingSummaryUpTo`、`lastPlan`（与 pending/slotFill 共存）。

| 环境变量 | 默认 | 说明 |
|----------|------|------|
| `AI_TOPIC_TTL_MINUTES` | 45 | 会话主题过期，与 pending TTL 一致 |
| `AI_USE_PIPELINE` | true | `false` 回退 `legacyChatTurn` |
| `AI_USE_MULTI_PLAN` | true | `false` 回退单意图整句执行 |
| `AI_CONTEXT_PARSE_LLM` | false | 可选轻量 LLM 解析追问槽位 |

**本地验证：** `npx tsx src/scripts/verifyMemoryPipeline.ts`（「本月消费分析」→「其中午餐罗列明细」）。

设计详案：[docs/superpowers/specs/2026-07-10-agent-memory-context-pipeline-design.md](docs/superpowers/specs/2026-07-10-agent-memory-context-pipeline-design.md)、[docs/superpowers/specs/2026-07-10-multi-intent-execution-plan-design.md](docs/superpowers/specs/2026-07-10-multi-intent-execution-plan-design.md)


### 8.2 Agent Kernel 模块详解

目录：`backend/src/ai/kernel/`

| 模块 | 文件 | 职责 |
|------|------|------|
| **入口** | `chatTurn.ts` | 薄委托 `pipeline.runChatTurn`（兼容 re-export） |
| | `legacyChatTurn.ts` | `AI_USE_PIPELINE=false` 回退路径 |
| **路由** | `router/intentRouter.ts` | pending 优先 → 删改 → 预算 → 类目 → 记账 → 查账 → general |
| **检测器** | `router/detectors/*` | budget / category / destructive 专用规则 |
| **规划** | `planner/intentPlanner.ts` | 复合句拆句（`AI_PLANNER_ENABLED`，执行仍过 Gate） |
| **执行器** | `executors/recordExecutor.ts` | Parse Pipeline → Gate → 落库 |
| | `executors/queryExecutor.ts` | spendingQueryIntent + SQL 聚合 |
| | `executors/budgetExecutor.ts` | 预算设置 preview |
| | `executors/categoryExecutor.ts` | 建类目 preview / slot |
| | `executors/destructiveExecutor.ts` | 删改账单/类目，始终 preview |
| | `executors/confirmExecutor.ts` | pending 确认/取消/过期 |
| | `executors/generalExecutor.ts` | 降级 `runChatAgent` |
| **门禁** | `gates/writeActionGate.ts` | 记账策略 **B**（见下表） |
| | `gates/readActionGate.ts` | 查账自动放行 |
| **会话** | `session/conversationState.ts` | `context_json` 读写、TTL 清理 |
| | `session/userAiPreferences.ts` | `ai_always_confirm_record` |
| **回复** | `composer/responseComposer.ts` | 模板组织；可选 LLM 润色 |

#### 8.2.1 记账 Gate 策略 B

| 条件 | 动作 |
|------|------|
| `amount <= 0` | slot_fill，追问金额 |
| `matchSource === 'default_leaf'` | preview |
| Router confidence = `medium` | preview |
| `users.ai_always_confirm_record = true` | preview |
| 删改/预算/类目写操作 | preview（破坏性始终 preview） |
| 其余高置信（如 leaf_keyword） | **executed** 直接 INSERT |

#### 8.2.2 Pending 策略 T4

| 规则 | 说明 |
|------|------|
| TTL | `AI_PENDING_TTL_MINUTES`（默认 45） |
| 确认 | 用户回复「确认」→ `confirmExecutor` 落库 |
| 取消 | 「取消」→ 清 pending |
| 过期 | 超时后确认 → `preview_expired`，提示重述 |
| 冲突 | 有 pending 时新发写操作 → 提醒先确认，**不覆盖** pending |
| 岔题 | 查账/闲聊可继续，回复末尾提醒 pending |

#### 8.2.3 IntentKind 一览

| kind | 典型触发 | Executor |
|------|----------|----------|
| `confirm_pending` / `reject_pending` | 「确认」「取消」 | confirmExecutor |
| `record` | 「昨天发工资 5000」「吃饭 35」 | recordExecutor |
| `spending_query` | 「昨天花了多少」 | queryExecutor |
| `spending_detail` | 「其中午餐罗列明细」（跟进） | spendingDetailExecutor |
| `budget_write` | 「总预算设为 5000」 | budgetExecutor |
| `category_write` | 「新建类目叫宠物」 | categoryExecutor |
| `destructive_write` | 「删除昨天那笔午餐」 | destructiveExecutor |
| `general` | 闲聊、复杂未覆盖 | generalExecutor → chatAgent |

### 8.3 Parse Pipeline（记账解析）

手动 `/parse`、Kernel `recordExecutor`、LangChain `create_transaction` Tool **共用**同一管道。

```
用户原文
  → TemporalResolver   （transactionDate + referenceTime + dayPart）
  → AmountExtractor    （金额 + 备注）
  → TypeInference      （expense / income）
  → CategoryClassifier （categoryMatcher，叶子优先）
  → assembleParseResult
```

**parseAgent** 编排：学习规则 → 强匹配 → LLM StructuredOutput → categoryMatcher 降级。

```mermaid
flowchart LR
  A[原文] --> B[temporalContext]
  B --> C[amountExtractor]
  C --> D[inferTransactionType]
  D --> E[categoryMatcher]
  E --> F[ParseResult]
  E -.->|规则不足| G[LLM]
  G --> E
```

| 模块 | 路径 | 输出 |
|------|------|------|
| messageIntent | `ai/parse/messageIntent.ts` | 记账 vs 查账 vs 普通 |
| temporalContext | `ai/parse/temporalContext.ts` | 单日 + 时段 |
| amountExtractor | `ai/parse/amountExtractor.ts` | amount, note |
| parsePipeline | `ai/parse/parsePipeline.ts` | 组装 ParsedTransactionResult |
| categoryMatcher | `ai/langchain/categoryMatcher.ts` | 叶子类目 + matchSource |
| categories 配置 | `config/categories.ts` | LEAF_CATEGORY_MATCH、时段窗口 |

**TemporalContext 要点：** 查账用区间（`spendingPeriod`），记账用单日+时段（`temporalContext`），均在服务端计算。

例：「昨天晚上花了 50 吃饭」→ 日期=昨天，dayPart=evening → 类目=**晚餐**（非服务器当前中午）。

**CategoryMatcher 优先级：** 叶子硬关键词 → 时段语义 → 时间窗口 → 文本含叶名 → 一级消解 → 默认叶子。

### 8.4 LangChain Agents 与 Tools（降级路径）

| Agent | 触发 API | 作用 |
|-------|----------|------|
| **parseAgent** | `POST /transactions/parse` | Parse Pipeline |
| **chatAgent** | Kernel `general` 或 `AI_USE_KERNEL=false` | Tool Calling 对话 |
| **reportAgent** | `GET /reports/ai-report` | 消费报告 narrative |
| **budgetAgent** | `POST /api/ai/budget-suggestions` | 预算建议 |

**Chat Agent 工具体系：**

```mermaid
flowchart TB
  LLM[大模型] --> SQL[SQL 只读 Tools]
  LLM --> Write[写 Tools]
  LLM --> RAG[RAG Tools 可选]

  SQL --> T1[get_monthly_spending_summary]
  SQL --> T2[get_category_breakdown]
  SQL --> T3[get_budget_status]
  SQL --> T4[query_transactions]

  Write --> W1[create_transaction]
  Write --> W2[set_monthly_budgets]
  Write --> W3[create_category / delete_transaction ...]
```

- **精确查账** → SQL Tool + `spendingPeriod.ts` 算日期  
- **语义回忆**（「上次三亚」）→ RAG + SQL 二次验证  
- **陈述消费**（chatAgent 路径）→ `create_transaction` 内部仍走 Parse Pipeline  

**messageIntent 边界：** 有金额 + 记账动词 + 无「多少」→ 记账优先。  
「昨天晚上花了 50 吃饭」→ record；「昨天花了多少」→ spending_query。

### 8.5 业务场景矩阵

便于扩展新口语时定位应改模块（勿在 Agent 内堆补丁）。

#### 意图层

| ID | 用户示例 | 意图 | 主模块 |
|----|----------|------|--------|
| I-01 | 昨天晚上花了 50 吃饭 | 记账 | Kernel record / messageIntent |
| I-02 | 昨天花了多少 | 查账 | queryExecutor / spendingQueryIntent |
| I-03 | 本月一共花了多少 | 查账 | queryExecutor |
| I-04 | 你好 | 普通 | generalExecutor → chatAgent |
| I-05 | 吃饭 35 | 记账 preview | recordExecutor + Gate B |
| I-06 | 删除昨天午餐账单 | 删改 preview | destructiveExecutor |

#### 记账解析层

| ID | 用户示例 | 日期 | 类目 | 关键模块 |
|----|----------|------|------|----------|
| P-01 | 奶茶 18 | 今天 | 奶茶 | leaf_keyword |
| P-03 | 昨天晚上花了 50 吃饭 | 昨天 | 晚餐 | temporalContext + dayPart |
| P-08 | 工资到账 8000 | 今天 | 工资 | type=income |
| P-09 | 吃饭 35 | 今天 | 日用品等 | default_leaf → preview |

#### 查账层

| ID | 用户示例 | Tool | 模块 |
|----|----------|------|------|
| Q-01 | 今天花了多少 | get_monthly_spending_summary | spendingPeriod |
| Q-06 | 本月餐饮占比 | get_category_breakdown | spendingQueryIntent |
| Q-08 | 预算还剩多少 | get_budget_status | budget Tool |

#### 扩展口语时改哪里

| 新需求 | 优先改动 |
|--------|----------|
| 新相对日期 | `temporalContext.ts` / `spendingPeriod.ts` |
| 新餐次/通勤 | `categories.ts` + `categoryMatcher.ts` |
| 新查账问法 | `spendingQueryIntent.ts` |
| 记账 vs 查账混淆 | `messageIntent.ts` |
| 新写操作类型 | Kernel detector + executor + confirmExecutor |
| 新叶子类目 | `categories.ts` + initDb 种子 |

### 8.5.1 级联语义层（SemanticMatcher）

记账/查账在 L1 规则不确定时，经 **L2 Embedding 相似度** 兜底，仍不确定再走 **L3 LLM**。

```
L1 规则（关键词/正则，免费）
  → L2 SemanticMatcher（embedQuery ×1 + Chroma category_semantics）
  → L3 parseAgent LLM
```

| 模块 | 路径 |
|------|------|
| SemanticMatcher | `backend/src/ai/semantic/semanticMatcher.ts` |
| 离线索引 | `npm run semantic:index` → `category_semantics`、`intent_exemplars` |
| 语义学习闭环 | 落库/Ppreview 确认后异步写入用户短语向量 + `ai_learning_rules` |

环境变量：`AI_SEMANTIC_MATCHER`（默认开）、`AI_SEMANTIC_THRESHOLD`（0.72）、`AI_SEMANTIC_LEARN_DAILY_MAX`（20）。

### 8.6 RAG 与 Chroma

| 项目 | 说明 |
|------|------|
| 向量库 | Chroma，`CHROMA_URL`（默认 `http://localhost:8000`） |
| Embedding | 智谱 `embedding-2`，需 `ZHIPU_API_KEY` |
| Collections | `user_transactions`、`financial_knowledge`、`user_reports`、**`category_semantics`**、**`intent_exemplars`** |
| 就绪 | `isChromaAvailable()` heartbeat + Embedding；`categorySemanticsReady` 需 `semantic:index` |
| 对话字段 | `ragAvailable: true` 表示挂载 RAG Tools |
| 索引 | 交易 CRUD 增量；`POST /api/ai/reindex` 全量；`npm run semantic:index` 类目语义 |
| 降级 | Chroma 不可用时跳过 RAG/L2，**L1 + L3 仍可用** |

```bash
npm run chroma:up      # 启动
npm run chroma:check   # 诊断 JSON
npm run semantic:index # 类目/意图语义向量
```

---

## 9. 安全与配置

### 9.1 环境变量

| 变量 | 默认 | 用途 |
|------|------|------|
| `JWT_SECRET` | dev 占位 | JWT（生产 ≥32 字符必填） |
| `DATABASE_URL` / `DB_*` | localhost:3307 | MySQL |
| `RSA_PRIVATE_KEY_PATH` | — | 登录密码 RSA 解密 |
| `ZHIPU_API_KEY` | 空 | 平台 LLM + Embedding |
| `CHROMA_URL` | `http://localhost:8000` | RAG |
| `AI_KEY_ENCRYPTION_SECRET` | dev 占位 | BYOK Key AES（生产 ≥32 字符） |
| `AI_CHAT_MEMORY_WINDOW` | 20 | Agent 历史窗口 |
| `AI_CHAT_RETENTION_DAYS` | 90 | 会话清理保留天数 |
| **`AI_USE_KERNEL`** | **true** | 启用 Agent Kernel（`false`/`0` 回退 chatAgent） |
| **`AI_USE_PIPELINE`** | **true** | Memory Pipeline 编排（`false` 回退 legacyChatTurn） |
| **`AI_TOPIC_TTL_MINUTES`** | **45** | 会话主题 lastTopic 过期分钟数 |
| **`AI_CONTEXT_PARSE_LLM`** | **false** | Memory 追问可选轻量 LLM 槽位解析 |
| **`AI_PENDING_TTL_MINUTES`** | **45** | pending 过期分钟数 |
| **`AI_PLANNER_ENABLED`** | **true** | 多意图 LLM 拆句 |
| **`AI_USE_MULTI_PLAN`** | **true** | ExecutionPlan 多意图主路径（`false` 整句单步执行） |
| **`AI_COMPOSER_POLISH`** | **false** | Kernel 回复 LLM 润色 |
| `CORS_ORIGIN` | localhost:5173 | 跨域白名单 |

定义与校验见 `backend/src/config/env.ts`；示例见 `backend/.env.example`。

### 9.2 安全边界

- AI 对话 **不提供** 注册、改密、隐私锁等认证写操作  
- 所有 SQL / 写库限定当前 `userId` 闭包  
- 生产：Helmet、分级限流、密钥 fail-fast  

---

## 10. 相关文档索引

| 文档 | 内容 |
|------|------|
| [README.md](README.md) | 快速开始、命令 |
| [database/SCHEMA.md](database/SCHEMA.md) | 表字段、索引、ER |
| [backend/COMMENTS.md](backend/COMMENTS.md) | 后端注释约定 |
| [docs/requirements/INDEX.md](docs/requirements/INDEX.md) | 需求变更归档 |
| [openspec/specs/](openspec/specs/) | 行为规格（OpenSpec） |
| [docs/superpowers/specs/2026-07-09-agent-kernel-design.md](docs/superpowers/specs/2026-07-09-agent-kernel-design.md) | Agent Kernel 设计详案 |
| [docs/superpowers/specs/2026-07-10-agent-memory-context-pipeline-design.md](docs/superpowers/specs/2026-07-10-agent-memory-context-pipeline-design.md) | Memory Context Pipeline 设计详案 |

---

## 11. 常见问题

**Q：`ragAvailable` 为什么是 false？**  
A：本地未启动 Chroma 或 heartbeat 失败。精确查账与 Kernel 记账不依赖 RAG。

**Q：AI 说「本月 0 元」但明明有账？**  
A：Kernel 查账走 `queryExecutor` 直接 SQL；若走 chatAgent 路径，须调 SQL Tool。勿在未查库时编造金额。

**Q：「昨天晚上花了 50 吃饭」记成今天午餐？**  
A：检查 Parse Pipeline：`messageIntent` 是否误判查账、`temporalContext` 是否解析昨天、`categoryMatcher` 是否用 `referenceTime`。Kernel 默认路径见 §8.2–8.3。

**Q：「吃饭 35」为什么没直接落库？**  
A：Gate 策略 B：`default_leaf` 或 medium 置信走 preview，需用户「确认」。可在 profile 开启 `ai_always_confirm_record` 强制全部 preview。

**Q：pending 确认后没反应？**  
A：检查是否过期（45min）、`context_json` migration 是否已执行（`npm run db:migrate`）。

**Q：`AI_USE_KERNEL=false` 有什么用？**  
A：紧急回退整路 LangChain chatAgent，用于对比或排障。

**Q：改表结构要改哪些文件？**  
A：`database/schema.sql` → `prisma/schema.prisma` → `SCHEMA.md` → `database/migrations/`。

**Q：生产 RAG 怎么部署？**  
A：`docker-compose.prod.yml` 含 `chromadb`；backend 设 `CHROMA_URL=http://chromadb:8000`。
