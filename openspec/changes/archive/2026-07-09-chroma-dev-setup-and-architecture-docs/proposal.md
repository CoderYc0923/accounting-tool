## Why

开发者需要确认 Chroma/RAG 是否真正可用，但本地 `docker-compose.yml` 仅启动 MySQL，导致 `CHROMA_URL=http://localhost:8000` 默认不可达、`ragAvailable` 恒为 false。同时缺少一份面向开发者的**端到端业务与技术设计**总览文档，新人难以快速理解前后端与数据库如何协作。

## What Changes

- 诊断结论写入文档：当前代码接入正确，本地缺 Chroma 容器
- 本地 `docker-compose.yml` 增加 **chromadb** 服务（与生产 compose 对齐）
- 新增 `backend/src/scripts/checkChromaHealth.ts` 与 `npm run chroma:check`
- 根目录 **`ARCHITECTURE.md`**：业务流程、前后端分层、API 域、数据库 ER、AI/RAG 链路、部署拓扑
- **`npm run dev:backend`**（及根目录 `npm run dev`）通过 `predev:backend` 自动执行 `chroma:up`
- README 增加架构文档与 Chroma 本地启动说明

## Capabilities

### New Capabilities

- `project-architecture-documentation`：根目录开发者架构总览文档要求

### Modified Capabilities

- `local-dev-workflow`：本地 Docker 可选启动 Chroma；健康检查脚本
- `ai-rag-retrieval`：Chroma 健康诊断与 RAG 就绪条件说明

## Impact

- **根目录**：`ARCHITECTURE.md`、`docker-compose.yml`、`package.json`
- **backend/**：诊断脚本、`package.json` script
- **README.md**：链接与 Chroma 说明
