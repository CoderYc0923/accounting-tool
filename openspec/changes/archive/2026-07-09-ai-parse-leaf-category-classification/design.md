## Context

**类目模型**：一级分组（`parent_id=null`）→ 二级叶子（`parent_id` 指向分组）。`transactions.category_id` 应优先指向叶子。

**用户要求（本变更范围）**：
1. **不仅餐饮** — 交通、购物、居住、娱乐、医疗、人情、收入等全部分组均需完善关键词与可推断规则
2. **全类目支持时段/语境推断** — 各叶子可配置时间窗口；无窗口的叶子靠关键词
3. **匹配优先级**：**二级叶子 > 一级分组 > 最后一级叶子兜底**

## Goals / Non-Goals

**Goals:**
- 「今天中午吃饭」→ 午餐；「早上坐地铁」→ 地铁；「充话费 50」→ 网费
- 任意路径（关键词/LLM/学习规则）输出前统一过 `resolveToLeafCategory`
- 配置集中、可测试、可扩展用户自定义子类

**Non-Goals:**
- 三级类目、历史数据迁移、前端类目 UI 改造

## Decisions

### 1. 配置结构（`config/categories.ts`）

```ts
/** 二级叶子：关键词 + 可选时段窗口 */
export interface LeafCategoryMatchConfig {
  keywords: string[];
  /** 本地时间 HH:mm；softPhrases 命中 + 落在窗口内 → 加权匹配该叶子 */
  timeWindows?: Array<{ start: string; end: string; softPhrases?: string[] }>;
}

export const LEAF_CATEGORY_MATCH: Record<string, LeafCategoryMatchConfig> = {
  午餐: { keywords: ['午餐','午饭','食堂','吃饭','用餐'], timeWindows: [{ start:'10:30', end:'14:30', softPhrases:['吃饭','用餐','吃了'] }] },
  地铁: { keywords: ['地铁','轨道交通','轨交'], timeWindows: [{ start:'07:00', end:'09:30' }, { start:'17:00', end:'19:30' }] },
  打车: { keywords: ['打车','滴滴','出租车','网约车'], timeWindows: [{ start:'22:00', end:'05:59' }] },
  网费: { keywords: ['话费','流量','宽带','网费','充值'] },
  工资: { keywords: ['工资','薪资','薪水'], timeWindows: [{ start:'01', end:'05', softPhrases:['工资','发薪'] }] }, // 月初语境可另用文本「发工资」
  // … SYSTEM_CATEGORIES 下每个叶子均须有 entries
};

/** 一级分组：仅在二级未命中时用于缩小搜索范围 */
export const PARENT_CATEGORY_KEYWORDS: Record<string, string[]> = {
  餐饮美食: ['餐饮','吃饭','餐厅','饭店','美食'],
  交通出行: ['交通','出行','路费','坐车'],
  // …
};

/** 类型级默认叶子（最后一级兜底） */
export const DEFAULT_LEAF_BY_TYPE: Record<'expense' | 'income', string> = {
  expense: '日用品',
  income: '工资',
};
```

`CATEGORY_KEYWORDS` 保留为 `LEAF_CATEGORY_MATCH` 的扁平导出，兼容旧引用。

### 2. 匹配优先级（固定顺序）

`matchCategory(text, categories, now)` 返回 `{ categoryId, categoryName, parentCategoryName?, matchSource, matchLevel: 'leaf'|'parent'|'default_leaf' }`：

| 顺序 | 来源 | 说明 |
|------|------|------|
| 1 | `learning_rule` | 用户学习规则（已是叶子或父级，需 resolve） |
| 2 | `leaf_keyword` | 二级叶子关键词直命中 |
| 3 | `leaf_time` | 二级叶子时段 + softPhrases 推断 |
| 4 | `leaf_name` | 文本包含叶子名 |
| 5 | `llm` | Structured output（后处理 resolve） |
| 6 | `parent_then_leaf` | 一级 `PARENT_KEYWORDS` 命中 → **仅在该父下子叶**再跑 2–4 |
| 7 | `parent_only` | 父有子叶但未命中任何子叶 → **不**停在一级，继续 8 |
| 8 | `default_leaf` | 该类型 `DEFAULT_LEAF_BY_TYPE` 叶子（如支出→日用品） |

**原则**：只要父分组下存在子叶，**禁止**最终 `categoryId` 指向一级分组（除非用户自定义分组无子节点）。

### 3. categoryMatcher 模块

**文件**：`backend/src/ai/langchain/categoryMatcher.ts`

核心函数：
- `buildCategoryTree(categories)` — 父→子索引
- `matchLeafCategories(text, tree, now)` — 跑优先级 2–4
- `matchParentCategory(text, tree)` — 优先级 6
- `resolveToLeafCategory(candidate, text, tree, now)` — LLM/规则返回父级名时子叶消解
- `getDefaultLeafCategory(type, tree)` — 优先级 8

### 4. parsePrompt

层级列表 + 规则：
- 必须从「父: 子1、子2…」中选择**一个子名**
- 禁止返回父分组名
- 示例：「35元午饭」→ 午餐

### 5. parseAgent 集成

1. 查询 `id, name, parent_id, type`
2. 学习规则 → `resolveToLeafCategory`
3. 无 LLM：`categoryMatcher.match` 全规则链
4. 有 LLM：invoke 后 `resolveToLeafCategory(parsed.categoryName, text)`
5. 仍无有效 `categoryId` → `default_leaf`

### 6. 全类目关键词补全范围

对 `SYSTEM_CATEGORIES` 每个叶子至少 3 个口语关键词；一级分组至少 2 个 `PARENT_KEYWORDS`。时段推断至少覆盖：

| 分组 | 时段推断示例 |
|------|----------------|
| 餐饮 | 早/午/晚餐次 |
| 交通 | 通勤高峰→地铁/公交；深夜→打车 |
| 收入 | 「发工资」→ 工资（文本优先于纯时段） |
| 其余 | 无可靠时段则仅关键词，不强行推断 |

## Risks / Trade-offs

- **[Risk] 时段误判** → 关键词优先于纯时段；窗口外 softPhrases 不单独触发
- **[Risk] 兜底「日用品」过粗** → 可接受，优于一级分组或 null
- **[Trade-off] 配置体积增大** → 集中在一个文件 + 单测保障

## Migration Plan

1. 扩展 `categories.ts` 配置
2. 上线 `categoryMatcher` + parseAgent 集成
3. 无 DB 迁移

## Open Questions

（无）
