## 1. 全类目配置

- [x] 1.1 `config/categories.ts`：新增 `LEAF_CATEGORY_MATCH`（全叶子 keywords + 可选 timeWindows）、`PARENT_CATEGORY_KEYWORDS`、`DEFAULT_LEAF_BY_TYPE`；保留 `CATEGORY_KEYWORDS` 兼容导出
- [x] 1.2 补全 8 个一级分组下**所有**预设叶子关键词（每叶子 ≥3 词）；餐饮/交通/收入等配置时段窗口
- [x] 1.3 文档注释：匹配优先级链说明

## 2. categoryMatcher 引擎

- [x] 2.1 新增 `categoryMatcher.ts`：`buildCategoryTree`、`matchLeafCategories`（关键词+时段+文本）、`matchParentThenLeaf`、`resolveToLeafCategory`、`getDefaultLeafCategory`
- [x] 2.2 严格执行优先级：二级 > 一级消解 > 默认叶子兜底；有子叶时禁止落一级 ID
- [x] 2.3 `categoryMatcher.test.ts`（≥20 用例）：餐饮/交通/购物/收入/兜底/父级消解/仅一级自定义

## 3. parseAgent 集成

- [x] 3.1 更新 `prompts/parse.ts`：层级类目 + 必须选叶子 + 多分组示例
- [x] 3.2 重构 `parseAgent.ts`：查询含 `parent_id`；学习规则/关键词/LLM 后统一 `categoryMatcher`
- [x] 3.3 可选：`ParsedTransactionResult.parentCategoryName`、`matchSource`

## 4. 对话记账

- [x] 4.1 确认 `createTransaction.ts` 经 parseAgent 自动获得叶子类目
- [x] 4.2 验证 `actionResults.data.categoryName` 不为一级分组名

## 5. 验收

- [x] 5.1 `npm test` 全通过
- [x] 5.2 「今天中午吃饭35」→ 午餐；「早上地铁6元」→ 地铁；「买了洗发水30」→ 日用品
- [x] 5.3 无法分类的支出 → 默认叶子「日用品」，非「购物消费」一级
