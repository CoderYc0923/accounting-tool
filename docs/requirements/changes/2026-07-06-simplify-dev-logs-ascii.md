# 开发日志简化为 ASCII 英文

| 字段 | 值 |
|------|-----|
| **变更 ID** | `simplify-dev-logs-ascii` |
| **归档日期** | 2026-07-06 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `backend-logging`（MODIFIED） |

## 背景

多轮 Windows UTF-8/GBK 编码修复未稳定解决问题。无法在 Node 侧可靠判断终端解码方式，最稳妥方案是开发日志改用 ASCII 英文，并删除过度工程化的编码包装代码。

## 变更内容

- logger 中文消息改为英文（如 `Server started`）
- 删除 consoleStream.ts、dev.mjs、iconv-lite
- dev 脚本恢复简洁 `tsx watch`
- 更新 backend-logging 规格：开发日志 ASCII 英文、任意终端可读

## 交付物

- 精简版 logger 与 dev 启动流程
- 移除 iconv-lite 依赖
- README 日志说明更新

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | logger、index、passwordCryptoService、initDb、package.json |
| frontend/ | 无变更 |
| database/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-06-simplify-dev-logs-ascii/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-06-simplify-dev-logs-ascii/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-06-simplify-dev-logs-ascii/tasks.md) |
