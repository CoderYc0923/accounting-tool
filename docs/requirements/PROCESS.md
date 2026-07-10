# 需求归档流程

本文说明 **OpenSpec 技术归档** 与 **团队需求 Markdown 归档** 的协作方式。

## 两份文档的分工

| 位置 | 读者 | 内容 |
|------|------|------|
| `openspec/changes/archive/` | 开发 / AI | proposal、design、tasks、specs（技术 source of truth） |
| `docs/requirements/` | 产品 / 测试 / 全员 | 中文摘要 + 链接（人类可读） |

`docs/superpowers/specs/` 存放 brainstorming 阶段的设计文档，与已交付变更归档分开维护。

## 何时更新

每次执行 **`/opsx:archive`** 归档一个 OpenSpec 变更后，**必须**同步更新需求归档：

1. 复制 [`_TEMPLATE.md`](./_TEMPLATE.md) 为 `changes/YYYY-MM-DD-<change-name>.md`
2. 从 archive 目录中的 `proposal.md`、`tasks.md` 提取摘要并填写
3. 在 [`INDEX.md`](./INDEX.md) **表格顶部**插入一行（最新在上）
4. 与 archive 同一 PR / commit 提交

## 填写指南

- **背景**：改写 proposal 的 Why，避免复制粘贴工程术语堆砌
- **变更内容**：保留 3–8 条核心 bullet，省略实现细节
- **交付物**：列出用户可感知或团队可验收的产出
- **OpenSpec 链接**：使用相对路径指向 `openspec/changes/archive/`，确保在 GitHub / IDE 中可点击

## 进行中变更

未归档的 active change（`openspec/changes/<name>/`）**不写入** INDEX，除非团队明确标注「进行中」并注明预计归档日期。

## Checklist（归档时勾选）

- [ ] OpenSpec 变更已移至 `openspec/changes/archive/YYYY-MM-DD-<name>/`
- [ ] 已创建 `docs/requirements/changes/YYYY-MM-DD-<name>.md`
- [ ] 已更新 `docs/requirements/INDEX.md`
- [ ] OpenSpec 链接在本地可打开
