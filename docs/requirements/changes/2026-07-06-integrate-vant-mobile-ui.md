# 接入 Vant 移动端 UI

| 字段 | 值 |
|------|-----|
| **变更 ID** | `integrate-vant-mobile-ui` |
| **归档日期** | 2026-07-06 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `frontend-mobile-ui` |

## 背景

前端以移动端 H5 为主，大量 Tailwind 手写样式在真机上易出现触控区过小、安全区不一致、键盘遮挡等问题，需要成熟移动端组件库统一交互体验。

## 变更内容

- 接入 Vant 4，配置按需引入与主题色 `#36B37E`
- 底部 TabBar、登录表单、Toast/Dialog/Loading 迁移为 Vant
- 各业务页面分批替换原生 input/button/列表
- 保留 Tailwind 用于布局与自定义卡片

## 交付物

- Vant 4 + unplugin-vue-components 配置
- MainLayout TabBar、各 View 组件迁移
- `frontend-mobile-ui` OpenSpec 规格
- `vant-theme.css` 主题覆盖

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | 无变更 |
| frontend/ | package.json、vite.config、layouts、views、styles |
| database/ | 无变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-07-06-integrate-vant-mobile-ui/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-07-06-integrate-vant-mobile-ui/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-07-06-integrate-vant-mobile-ui/tasks.md) |
