# 需求归档 Markdown 文档体系

| 字段 | 值 |
|------|-----|
| **变更 ID** | `requirements-archive-docs` |
| **归档日期** | 2026-07-06 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `requirements-archive-documentation` |

## 背景

OpenSpec 归档变更分散在 `openspec/changes/archive/`，对非开发同学不友好。团队需要统一的中文 Markdown 需求归档，便于回顾「做过什么、为什么做、交付了什么」，并规范后续每次归档后的文档更新。

## 变更内容

- 新建 `docs/requirements/` 目录（INDEX、PROCESS、模板、changes/）
- 回填 11 个历史归档变更的中文摘要
- README 增加需求归档入口
- archive skill 增加归档后更新需求文档 checklist

## 交付物

- `docs/requirements/INDEX.md` 总览索引（12 条含本变更）
- `docs/requirements/_TEMPLATE.md` 标准模板
- `docs/requirements/PROCESS.md` 协作流程
- `docs/requirements/changes/*.md` 各变更摘要
- `requirements-archive-documentation` OpenSpec 规格

## 影响范围

| 模块 | 说明 |
|------|------|
| docs/ | 新增 requirements 目录及全部归档 Markdown |
| README.md | 需求归档导航链接 |
| .cursor/skills/ | archive 流程补充步骤 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-06-requirements-archive-docs/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-06-requirements-archive-docs/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-06-requirements-archive-docs/tasks.md) |
