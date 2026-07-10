## Context

项目使用 OpenSpec 管理变更，已完成变更归档至 `openspec/changes/archive/YYYY-MM-DD-<name>/`，内含 proposal.md、design.md、tasks.md、specs/ 等工程向文档。团队需要一份**面向人的、中文的、可快速浏览**的需求归档，供产品/测试/新成员查阅。

当前已有 11 个归档变更（2026-06-30 至 2026-07-06），无统一索引。

## Goals / Non-Goals

**Goals:**

- 建立 `docs/requirements/` 作为唯一需求归档入口
- 每个归档变更有一份独立 Markdown，包含：背景、目标、交付物、影响范围、OpenSpec 原文链接
- INDEX.md 提供可排序的总览表
- 提供模板与流程，后续 archive 时按 checklist 更新

**Non-Goals:**

- 不替代 OpenSpec 原始 archive（仍以 openspec 为 source of truth）
- 不自动从 git 生成（首版手工回填 + 模板；可选后续脚本）
- 不包含未归档的进行中变更（active changes 不在 INDEX 中，除非标注「进行中」）

## Decisions

### 1. 目录结构

```
docs/requirements/
├── INDEX.md              # 总览索引
├── PROCESS.md            # 归档流程
├── _TEMPLATE.md          # 新条目模板
└── changes/
    ├── 2026-06-30-login-password-encryption.md
    ├── 2026-07-06-enterprise-production-foundation.md
    └── ...
```

**理由：** 扁平 `changes/` 子目录便于按日期排序；INDEX 单独文件便于 README 链接。

### 2. 单条归档文档结构（模板字段）

| 字段 | 来源 |
|------|------|
| 标题 / 变更 ID | archive 目录名 |
| 归档日期 | 目录前缀日期 |
| 状态 | 已归档 / 已实现 |
| 背景（Why） | proposal.md ## Why |
| 变更内容（What） | proposal.md ## What Changes（精简 bullet） |
| 交付物 | tasks.md 已完成项摘要 |
| 影响范围 | proposal.md ## Impact |
| 相关 Spec | proposal Capabilities |
| OpenSpec 原文 | 相对链接至 archive 目录 |

**理由：** 团队阅读友好，不复制完整 design/spec（避免双份维护），只摘要 + 链接。

### 3. INDEX.md 表格列

| 归档日期 | 变更名称 | 一句话摘要 | 文档 |
|----------|----------|------------|------|

按日期降序排列（最新在上）。

### 4. 后续 archive 流程

在 `PROCESS.md` 和 archive skill 中规定：

1. 执行 `/opsx:archive` 移动 OpenSpec 目录
2. 复制 `_TEMPLATE.md` → `changes/YYYY-MM-DD-<name>.md` 并填写
3. 在 `INDEX.md` 顶部插入一行
4. PR/commit 与 archive 同批提交

### 5. 与 docs/superpowers/specs/ 的关系

`docs/superpowers/specs/` 保留 brainstorming 设计文档；`docs/requirements/` 面向**已交付变更**的需求归档。两者不合并。

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 双份文档不同步 | PROCESS 规定 archive 时必须更新；模板强调「摘要 + 链接」而非全文复制 |
| 11 条回填工作量大 | tasks 拆分为逐条生成；内容从 proposal 提取，非重写 |
| 英文 OpenSpec 与中文归档不一致 | 归档文档统一中文，OpenSpec 链接供开发深入 |

## Migration Plan

1. 创建目录、模板、PROCESS、INDEX 骨架
2. 批量生成 11 份 changes/*.md
3. 填充 INDEX 全部行
4. README 加链接
5. 更新 archive skill checklist

## Open Questions

- （无）— 首版不引入自动生成脚本，后续可按 PROCESS 扩展
