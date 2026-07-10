## Why

OpenSpec 变更归档后，原始 proposal/design/tasks 分散在 `openspec/changes/archive/` 目录中，对非开发同学（产品、测试、运维）不友好，也不便于团队快速回顾「做过什么、为什么做、交付了什么」。需要建立统一的中文 Markdown 需求归档体系，回填已有 11 个归档变更，并规范后续每次 `/opsx:archive` 后的文档更新流程。

## What Changes

- 新建 `docs/requirements/` 目录，作为团队内部需求归档入口
- 新建 `docs/requirements/INDEX.md`：总览索引（日期、变更名、摘要、状态、OpenSpec 链接）
- 新建 `docs/requirements/_TEMPLATE.md`：后续归档变更的标准 Markdown 模板
- 新建 `docs/requirements/PROCESS.md`：归档流程说明（何时写、谁负责、与 OpenSpec 的关系）
- 为现有 11 个已归档变更各生成一份 `docs/requirements/changes/<date>-<name>.md` 需求摘要
- README 增加「需求归档」导航链接
- 更新 `.cursor/skills/openspec-archive-change/SKILL.md` 或等效文档，在 archive 步骤中增加「更新需求归档 Markdown」检查项

## Capabilities

### New Capabilities

- `requirements-archive-documentation`: 需求归档 Markdown 的目录结构、文档模板、索引维护与归档后更新流程

### Modified Capabilities

- （无）

## Impact

- **docs/**：新增 `requirements/` 目录及 11+ 份 Markdown 文件
- **README.md**：增加需求归档入口
- **openspec/**：无行为变更，仅增加对 archive 目录的人类可读镜像
- **.cursor/skills/**：archive 流程补充文档更新步骤
