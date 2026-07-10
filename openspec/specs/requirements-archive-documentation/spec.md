# requirements-archive-documentation

## ADDED Requirements

### Requirement: 需求归档目录入口

项目 SHALL 提供 `docs/requirements/INDEX.md` 作为团队内部需求归档的总览入口，README SHALL 包含指向该文件的链接。

#### Scenario: 从 README 导航

- **WHEN** 团队成员阅读项目 README
- **THEN** 可找到「需求归档」或等价小节
- **AND** 点击链接可打开 `docs/requirements/INDEX.md`

#### Scenario: 索引包含全部已归档变更

- **WHEN** 打开 `docs/requirements/INDEX.md`
- **THEN** 表格列出 `openspec/changes/archive/` 下每个已归档变更
- **AND** 每行包含归档日期、变更名称、一句话摘要及详情文档链接

### Requirement: 单变更需求归档文档

每个已归档 OpenSpec 变更 SHALL 在 `docs/requirements/changes/` 下有一份对应的 Markdown 文件，命名格式为 `YYYY-MM-DD-<change-name>.md`。

#### Scenario: 文档结构完整

- **WHEN** 打开任意 `docs/requirements/changes/*.md`
- **THEN** 文档包含：背景、变更内容、交付物、影响范围、OpenSpec 原文链接
- **AND** 使用中文撰写，面向团队非开发成员可读

#### Scenario: 链接至 OpenSpec 原文

- **WHEN** 阅读需求归档文档
- **THEN** 可通过相对路径链接跳转至 `openspec/changes/archive/` 中对应目录的 proposal.md

### Requirement: 归档文档模板

项目 SHALL 提供 `docs/requirements/_TEMPLATE.md`，定义新归档条目的标准章节与占位符。

#### Scenario: 模板可用

- **WHEN** 维护者需要为新归档变更创建文档
- **THEN** 可复制 `_TEMPLATE.md` 并重命名为 `YYYY-MM-DD-<name>.md`
- **AND** 按模板章节填写即可满足单变更文档结构要求

### Requirement: 归档流程说明

项目 SHALL 提供 `docs/requirements/PROCESS.md`，说明需求归档与 OpenSpec archive 的协作流程。

#### Scenario: 流程可执行

- **WHEN** 维护者完成一次 `/opsx:archive`
- **THEN** 可按 PROCESS.md 步骤更新 INDEX 与 changes 文档
- **AND** 流程明确 OpenSpec archive 为技术 source of truth，需求归档为人类可读摘要

### Requirement: 归档后更新义务

每次 OpenSpec 变更归档时，维护者 MUST 同步更新 `docs/requirements/INDEX.md` 并新增或更新对应的 `changes/*.md` 文件。

#### Scenario: 新变更归档后索引更新

- **WHEN** 新变更 `my-feature` 于 2026-08-01 归档
- **THEN** `docs/requirements/changes/2026-08-01-my-feature.md` 存在
- **AND** `INDEX.md` 包含该变更的一行记录
