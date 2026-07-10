# 混合本地开发工作流

| 字段 | 值 |
|------|-----|
| **变更 ID** | `hybrid-local-dev` |
| **归档日期** | 2026-07-01 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `local-dev-workflow` |

## 背景

项目已有 Docker MySQL 与本地 dev 能力，但 docker-compose 含未就绪的 backend/frontend 服务，README 仍描述旧的手动导入 SQL 流程，环境变量也未对齐，新人容易踩坑。

## 变更内容

- `docker-compose.yml` 默认仅启动 db 服务
- 统一根目录与 backend 的数据库环境变量说明（端口 3307）
- 根 `package.json` 增加 `db:up`、`dev` 等便捷脚本
- README 快速开始改为混合模式三步流程
- 移除 compose 中误导性的 backend/frontend 服务块

## 交付物

- 精简版 `docker-compose.yml`（仅 MySQL）
- 根目录 dev 脚本与 `.env.example`
- `local-dev-workflow` OpenSpec 规格
- 更新后的 README 快速开始

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | `.env.example` 注释对齐 |
| frontend/ | 无代码变更（Vite 代理已就绪） |
| database/ | Docker init 自动建表 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-01-hybrid-local-dev/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-01-hybrid-local-dev/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-01-hybrid-local-dev/tasks.md) |
