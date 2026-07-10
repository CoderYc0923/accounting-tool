# 需求归档索引

团队内部需求归档总览。每条变更有一份中文摘要文档，OpenSpec 原文链接供开发深入查阅。

- **归档流程：** [PROCESS.md](./PROCESS.md)
- **新条目模板：** [_TEMPLATE.md](./_TEMPLATE.md)
- **技术归档（source of truth）：** `openspec/changes/archive/`

> 按归档日期降序排列（最新在上）。共 24 条已归档变更。

| 归档日期 | 变更名称 | 一句话摘要 | 文档 |
|----------|----------|------------|------|
| 2026-07-10 | multi-intent-execution-plan | 多意图 ExecutionPlan：逗号/双日期拆句、非阻塞执行、Preview A | [详情](./changes/2026-07-10-multi-intent-execution-plan.md) |
| 2026-07-10 | fix-home-dashboard-refresh-after-quick-ask | 首页 AiQuickAsk 写操作后 dashboard 同页即时刷新 | [详情](./changes/2026-07-10-fix-home-dashboard-refresh-after-quick-ask.md) |
| 2026-07-10 | ai-family-group-invite-rename | AI 创建家庭邀请码弹窗 + 家庭改名 + slot_fill 对齐 | [详情](./changes/2026-07-10-ai-family-group-invite-rename.md) |
| 2026-07-10 | agent-memory-context-pipeline | Memory Pipeline + lastTopic + spending_detail 多轮追问修复 | [详情](./changes/2026-07-10-agent-memory-context-pipeline.md) |
| 2026-07-10 | fix-ai-session-stream-datetime-swipe | AI 会话生命周期 + 打字机流式 + 时间格式 + 右滑删除修复 | [详情](./changes/2026-07-10-fix-ai-session-stream-datetime-swipe.md) |
| 2026-07-09 | agent-kernel-deterministic-execution | Agent Kernel 确定性记账/查账 + Gate preview + pending T4 | [详情](./changes/2026-07-09-agent-kernel-deterministic-execution.md) |
| 2026-07-09 | fix-ai-chat-budget-timeout | AI 设预算 45s 超时 + 批量预算 Tool + 类目删改 | [详情](./changes/2026-07-09-fix-ai-chat-budget-timeout.md) |
| 2026-07-09 | fix-ai-chat-monthly-spending-query | AI 查账聚合 Tool + spendingPeriod + Prompt 路由 | [详情](./changes/2026-07-09-fix-ai-chat-monthly-spending-query.md) |
| 2026-07-09 | chroma-dev-setup-and-architecture-docs | 本地 Chroma Docker + 架构总览 ARCHITECTURE.md | [详情](./changes/2026-07-09-chroma-dev-setup-and-architecture-docs.md) |
| 2026-07-08 | ai-chat-history-lifecycle | AI 对话 Memory 窗口、分页加载与 90 天保留清理 | [详情](./changes/2026-07-08-ai-chat-history-lifecycle.md) |
| 2026-07-08 | ai-agent-langchain-rag | LangChain Agent + RAG、AI 对话助手、DeepSeek BYOK、预算建议 | [详情](./changes/2026-07-08-ai-agent-langchain-rag.md) |
| 2026-07-07 | sync-prisma-database-schema | Prisma 与 schema.sql 索引同步及三文件维护规范 | [详情](./changes/2026-07-07-sync-prisma-database-schema.md) |
| 2026-07-06 | requirements-archive-docs | 团队需求归档 Markdown 体系与 11 条历史回填 | [详情](./changes/2026-07-06-requirements-archive-docs.md) |
| 2026-07-06 | enterprise-production-foundation | 企业级安全加固、生产 Docker 部署与性能基线 | [详情](./changes/2026-07-06-enterprise-production-foundation.md) |
| 2026-07-06 | simplify-dev-logs-ascii | 开发日志改 ASCII 英文，彻底解决 Windows 乱码 | [详情](./changes/2026-07-06-simplify-dev-logs-ascii.md) |
| 2026-07-06 | polish-charts-visual-design | 图表视觉规范，对齐品牌色与深浅色模式 | [详情](./changes/2026-07-06-polish-charts-visual-design.md) |
| 2026-07-06 | integrate-vant-mobile-ui | 接入 Vant 4 移动端 UI 组件库 | [详情](./changes/2026-07-06-integrate-vant-mobile-ui.md) |
| 2026-07-06 | document-database-schema | 数据库 8 张表中文结构文档 | [详情](./changes/2026-07-06-document-database-schema.md) |
| 2026-07-06 | add-backend-code-comments | 后端中文注释规范与核心模块注释 | [详情](./changes/2026-07-06-add-backend-code-comments.md) |
| 2026-07-02 | optimize-auth-login-latency | 登录链路优化，合并 profile 减少请求 | [详情](./changes/2026-07-02-optimize-auth-login-latency.md) |
| 2026-07-01 | fix-windows-dev-log-encoding | Windows 开发日志 UTF-8 修复（已演进为 ASCII 方案） | [详情](./changes/2026-07-01-fix-windows-dev-log-encoding.md) |
| 2026-07-01 | backend-structured-logging | Pino 结构化日志与 HTTP 访问日志 | [详情](./changes/2026-07-01-backend-structured-logging.md) |
| 2026-07-01 | hybrid-local-dev | 混合本地开发：Docker 仅 MySQL，应用在宿主机 | [详情](./changes/2026-07-01-hybrid-local-dev.md) |
| 2026-06-30 | login-password-encryption | 登录密码 RSA 传输加密 | [详情](./changes/2026-06-30-login-password-encryption.md) |
