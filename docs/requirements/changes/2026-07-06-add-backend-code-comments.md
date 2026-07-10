# 后端中文代码注释

| 字段 | 值 |
|------|-----|
| **变更 ID** | `add-backend-code-comments` |
| **归档日期** | 2026-07-06 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `backend-code-documentation` |

## 背景

后端 20+ 个 TypeScript 文件几乎无中文注释，新手难以理解请求链路、RSA/bcrypt 安全流程及 Prisma 用法。

## 变更内容

- 制定后端中文注释规范（解释意图与流程，避免复述代码）
- 为核心模块分批补充注释：index、middleware、routes、services、config
- 新增 `.cursor/rules/backend-comments.mdc` 约束后续 AI/人工改动
- README 增加后端代码导读

## 交付物

- `backend/COMMENTS.md` 注释规范摘要
- 全后端核心文件中文注释
- `backend-code-documentation` OpenSpec 规格
- Cursor rule 持久化规范

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | `src/**/*.ts` 注释补充 |
| frontend/ | 无变更 |
| database/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-06-add-backend-code-comments/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-06-add-backend-code-comments/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-06-add-backend-code-comments/tasks.md) |
