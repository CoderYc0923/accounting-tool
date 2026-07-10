# Chroma 本地开发与架构总览文档

| 字段 | 值 |
|------|-----|
| **变更 ID** | `chroma-dev-setup-and-architecture-docs` |
| **归档日期** | 2026-07-09 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `project-architecture-documentation`、`local-dev-workflow`、`ai-rag-retrieval` |

## 背景

本地开发仅启动 MySQL，Chroma 默认不可达导致 `ragAvailable` 恒为 false；同时缺少一份面向开发者的全栈架构说明，新人难以理解业务与前后端协作。

## 变更内容

- 本地 `docker-compose.yml` 增加 chromadb 服务
- 新增 Chroma 健康诊断脚本 `npm run chroma:check`
- 根目录 `npm run dev:backend` 通过 `predev:backend` 自动拉起 Chroma
- 根目录新增 `ARCHITECTURE.md` 开发者架构总览
- README 补充 Chroma 与架构文档链接

## 交付物

- `ARCHITECTURE.md`（业务流、前后端、DB、AI/RAG、部署）
- `docker-compose.yml` chromadb 服务
- `backend/src/scripts/checkChromaHealth.ts`
- 根/package.json：`chroma:up`、`chroma:check`、`predev:backend`

## 影响范围

| 模块 | 说明 |
|------|------|
| 根目录 | ARCHITECTURE.md、docker-compose、package.json |
| backend/ | 诊断脚本、chroma:check |
| README.md | 文档链接与 Chroma 说明 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-09-chroma-dev-setup-and-architecture-docs/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-09-chroma-dev-setup-and-architecture-docs/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-09-chroma-dev-setup-and-architecture-docs/tasks.md) |
