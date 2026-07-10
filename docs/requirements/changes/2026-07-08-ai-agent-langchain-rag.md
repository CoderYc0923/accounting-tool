# LangChain Agent + RAG 智能 AI 能力

| 字段 | 值 |
|------|-----|
| **变更 ID** | `ai-agent-langchain-rag` |
| **归档日期** | 2026-07-08 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | ai-agent-platform、ai-rag-retrieval、ai-chat-assistant、ai-model-byok、ai-budget-suggestions |

## 背景

原有 AI 能力集中在单体 `aiService.ts`，仅文本解析调用智谱，缺少标准 Agent 架构。本次以 LangChain.js 重构并扩展对话助手、LLM 报告文案、DeepSeek BYOK 与智能预算建议，同时引入 RAG 形成完整 Agent 开发链路。

## 变更内容

- 引入 LangChain 分层：`backend/src/ai/`（modelFactory、SQL Tools、RAG、4 个 Agent、orchestrator）
- 新增 Chroma 向量库（三 Collection）与智谱 embedding
- 新增 AI 对话 API、会话持久化、独立「AI 助手」Tab 与 `AiQuickAsk` 嵌入式组件
- 平台智谱 GLM-4-Flash + 用户 DeepSeek BYOK（AES 加密存储）
- LLM 消费报告 `narrative` 文案；AI 预算建议与一键采纳
- 新增 4 张 AI 数据库表及 `npm run db:migrate` 迁移脚本

## 交付物

- 后端 `/api/ai/*` 路由（chat、credentials、budget-suggestions、reindex）
- 前端 `AiAssistantView.vue`、`AiQuickAsk.vue`，Profile/Budget/Report/Home 集成
- `docs/guides/deepseek-byok-setup.md`、`docs/ai-knowledge/` 知识库
- 生产 `docker-compose.prod.yml` Chroma 侧车
- `backend/src/scripts/migrateDb.ts`（含 Docker + schema 校验）

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | 新增 `src/ai/`、`routes/ai.ts`；`aiService.ts` 薄门面 |
| frontend/ | AI Tab、快捷问答、Profile BYOK 配置 |
| database/ | 4 张 AI 表、migration 002、SCHEMA.md 更新 |
| docs/ | BYOK 教程、财务知识库 Markdown |
| deploy/ | Chroma 服务、`CHROMA_URL`、`AI_KEY_ENCRYPTION_SECRET` |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-08-ai-agent-langchain-rag/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-08-ai-agent-langchain-rag/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-08-ai-agent-langchain-rag/tasks.md) |
