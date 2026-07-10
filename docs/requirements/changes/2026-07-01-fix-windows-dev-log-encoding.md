# Windows 开发日志 UTF-8 修复

| 字段 | 值 |
|------|-----|
| **变更 ID** | `fix-windows-dev-log-encoding` |
| **归档日期** | 2026-07-01 |
| **状态** | 已归档 / 已实现（后续被 simplify-dev-logs-ascii 演进） |
| **相关 Spec** | `backend-logging`（MODIFIED） |

## 背景

Windows PowerShell / Cursor 终端下 Pino 中文日志乱码，ANSI 颜色转义残留为可见文本，根因是控制台 GBK 与 Node UTF-8 输出不匹配。

## 变更内容

- 启动时强制 stdout/stderr UTF-8
- Windows 下禁用 pino-pretty colorize
- dev 脚本增加 `chcp 65001` 等 UTF-8 初始化
- 更新 backend-logging 规格补充 Windows 可读性场景

## 交付物

- logger 与启动脚本 UTF-8 适配
- README Windows 日志排查说明
- backend-logging delta spec

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | logger.ts、index.ts、package.json dev 脚本 |
| frontend/ | 无变更 |
| database/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-01-fix-windows-dev-log-encoding/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-01-fix-windows-dev-log-encoding/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-01-fix-windows-dev-log-encoding/tasks.md) |
