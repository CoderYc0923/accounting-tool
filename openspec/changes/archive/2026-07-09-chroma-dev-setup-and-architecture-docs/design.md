## Context

**Chroma 诊断（2026-07-09 本地环境）：**

| 检查项 | 结果 |
|--------|------|
| `CHROMA_URL` | `http://localhost:8000`（env 默认） |
| Chroma heartbeat | ❌ 失败（无进程监听 8000） |
| Docker 容器 | 仅 `accounting-tool-db`，无 chromadb |
| `ZHIPU_API_KEY` | ✅ 已配置 |
| Embedding | ✅ 可用（有 Key） |
| `ragFullyOperational` | ❌ 需 Chroma + Embedding 同时就绪 |
| 代码接入 | ✅ `vectorStore.ts` / `ragIndexer.ts` / `retrievers.ts` / 生产 compose 均正确 |

结论：**接入逻辑正确，本地未启动 Chroma 服务**。

## Goals / Non-Goals

**Goals:**
- 一条命令启动本地 Chroma
- 一条命令诊断 RAG 就绪状态
- `ARCHITECTURE.md` 让开发者 30 分钟内理解全栈

**Non-Goals:**
- 不改动 RAG 业务逻辑或 Collection 设计
- 不替代 `database/SCHEMA.md` 字段级文档

## Decisions

### 1. 本地 docker-compose 增加 chromadb

镜像 `chromadb/chroma:0.6.3`，端口 `8000:8000`，volume 持久化，与 `docker-compose.prod.yml` 一致。

### 2. 健康检查脚本

`checkChromaHealth.ts` 输出 JSON：`chromaHeartbeat`、`embeddingReady`、`ragFullyOperational`、修复建议。

### 3. dev:backend 自动拉起 Chroma

根 `package.json` 使用 npm 生命周期 **`predev:backend`** → 先 `docker compose up -d chromadb`，再 `npm run dev --prefix backend`。`npm run dev`（concurrently）同样会触发，因它调用 `dev:backend`。

若 Docker 不可用或镜像拉取失败，backend 不会启动（fail-fast）。仅需 MySQL、不要 RAG 时可直接 `cd backend && npm run dev` 绕过根脚本。

### 4. ARCHITECTURE.md 结构

1. 产品与用户旅程
2. 系统拓扑（混合开发 / 生产 Docker）
3. 前端（路由、API、状态）
4. 后端（路由 → 服务 → AI orchestrator）
5. 数据库（表分组 + 指向 SCHEMA.md）
6. AI 子系统（Agent、Tool、RAG、Chroma）
7. 关键 API 一览
8. 环境变量与运维命令

## Risks / Trade-offs

- **[Risk] chroma:up 失败会阻断 dev:backend** → 可 `cd backend && npm run dev` 绕过；或先单独修复 Docker 网络/镜像
- **[Risk] 本地多占 ~256MB 内存** → 文档说明可选绕过方式
- **[Trade-off] 架构 doc 需随变更维护** → README 指向 ARCHITECTURE.md，重大变更时同步更新

## Migration Plan

1. `docker compose up -d chromadb`
2. `cd backend && npm run chroma:check` 应 exit 0
3. 可选 `POST /api/ai/reindex` 重建向量
