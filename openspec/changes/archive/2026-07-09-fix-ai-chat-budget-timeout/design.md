## Context

**用户请求示例**

```
帮我设置一下月度预算，总共1500元，停车费300，生活用费包括水电煤300
```

**当前预算数据模型**

| 存储位置 | 字段/行 | 含义 | 持久性 |
|---------|---------|------|--------|
| `users` | `monthly_budget` | 用户**默认月度总预算** | 设置后持续有效，直到再次修改 |
| `budgets` | `category_id=NULL`, `month=YYYY-MM` | 某月总预算快照（`applyBudgetSuggestions` 会写） | **仅该月** |
| `budgets` | `category_id=<uuid>`, `month=YYYY-MM` | 某月某类目预算上限 | **仅该月**；下月无行则预算页不显示该类目预算 |

**GET /api/budgets** 逻辑：

- `totalBudget` 来自 `users.monthly_budget`（非 budgets 表）
- `categoryBudgets` 来自 `budgets` 表 **当月** 行

**问题链路**

```
AiAssistantView → aiApi.chat (15s timeout)
  → chatAgent (maxIterations 8)
  → set_total_budget (写 users) ✓ 较快
  → set_category_budget × N (多次 LLM 迭代) → 总耗时 > 15s → 前端 canceled
  → 用户以为失败，但 users 已更新
```

## Goals / Non-Goals

**Goals:**

- 复合预算指令在 45s 内返回成功响应
- 一次 Tool 调用完成总预算 + 多类目预算
- 总预算双写 users + budgets（当月）与 `applyBudgetSuggestions` 一致
- AI 回复清晰说明总预算 vs 当月类目预算

**Non-Goals:**

- 不实现「类目预算自动复制到下月」
- 不改 budgets 表结构
- 不在本期做 SSE 流式替代（可后续优化）

## Decisions

### 1. 前端超时 45s

```typescript
aiApi.chat: api.post('/ai/chat', data, { timeout: 45000 })
```

AiAssistantView 超时 Toast：「AI 响应超时，请稍后重试；若已设置预算请到预算页确认」

### 2. 新增 set_monthly_budgets Tool

```typescript
schema: {
  totalAmount: number,
  categoryBudgets: { categoryName: string; amount: number }[],
  month?: string  // 默认当月
}
```

内部调用 `applyBudgetSuggestions` 或等价 `budgetService.setMonthlyBudgets`。

Prompt：用户一次性描述总预算 + 多类目时 **优先** 调用 `set_monthly_budgets`，禁止逐个 `set_category_budget`。

### 3. 统一 setTotalBudget

`setTotalBudget(userId, amount)`  SHALL：

1. `UPDATE users SET monthly_budget`
2. Upsert `budgets` 行：`user_id`, `month=current`, `category_id=NULL`, `amount`

与 `applyBudgetSuggestions` 总预算分支对齐。

### 4. 用户可见语义（AI 回复模板）

成功设置后回复示例：

> 已设置：总预算 ¥1500（默认持续有效，直至您再次修改）。  
> 本月（2026-07）类目预算：停车费 ¥300、水电燃气 ¥300。  
> 类目预算仅对应当月；下月需重新设置类目预算，总预算仍按 ¥1500 计算。

### 5. 类目名模糊匹配

「停车费」「水电煤」需 `resolveCategoryIdByName`；找不到时 Tool 返回 `missing`/`error` 列表，Agent 引导用户确认类目名（可 `list_categories`）。

### 6. 类目管理页自定义类目删改

**现状**：`PUT/DELETE /api/categories/:id` 已实现；`CategoriesView.vue` 仅对**二级 tag** 提供 `closeable` 删除，**无编辑**；**顶级自定义类目**（`parent_id=null`, `is_system=0`）无删改入口。

**选择**：

- 自定义类目（`is_system=0`）在列表中提供「编辑」「删除」
- 二级类目：`van-swipe-cell` 左滑露出编辑/删除（与 AI 助手会话列表一致）
- 顶级自定义分组：卡片标题旁展示编辑/删除按钮
- 编辑复用底部 `van-popup` 表单，调用 `categoryApi.update`
- 删除经 `vantConfirm` 确认后 `categoryApi.delete`
- 系统类目（`is_system=1`）不展示删改操作
- 新增类目时可选 **所属一级分组**（`parentId`），默认可选第一个 expense 父类目

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 45s 仍不够 | 批量 Tool 减少迭代；后续 SSE |
| 用户期望类目预算每月自动延续 | 文档 + AI 说明；后续可做「复制上月」功能 |
| 双写 users+budgets 冗余 | 与现有 REST apply 一致，GET 已依赖 users 作 total |

## Migration Plan

1. 后端 budgetService + Tool
2. 前端 timeout + Toast
3. SCHEMA.md 文档
4. 无 DB 迁移

## Open Questions

- （已决）总 budget 是否每月自动延续 — **users.monthly_budget 是**；**budgets 类目行否**
- （已决）超时后部分写入 — 批量 Tool 原子一次写入；前端提示去预算页确认
