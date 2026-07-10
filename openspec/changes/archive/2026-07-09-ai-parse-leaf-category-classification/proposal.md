## Why

用户通过 AI 对话或「智能解析」记账时，类目常停在**一级分组**（如「餐饮美食」），未落到**二级叶子**（如「午餐」）。根因不仅是餐饮：`parseAgent` 平铺类目、**全类目关键词不足**，且缺少**跨分组统一的时段/语境推断**与明确的**匹配优先级**（二级 > 一级 > 叶子兜底）。

## What Changes

- 新增 `categoryMatcher.ts`：统一类目树匹配引擎，严格执行优先级链
- **全类目**完善 `CATEGORY_KEYWORDS`（8 个一级分组下所有叶子）+ `PARENT_KEYWORDS`（一级分组口语）
- **全类目** `CATEGORY_TIME_HINTS`：各叶子可配置时段窗口 + 软触发词（不仅餐饮；如通勤时段→地铁/公交、深夜→打车、月初→工资等）
- 匹配优先级（固定）：**学习规则 → 二级叶子（关键词/时段/文本）→ LLM 叶子 → 一级分组消解再匹配子叶 → 一级兜底（仅当无子叶）→ 系统默认叶子兜底**（如支出「日用品」）
- 更新 `parsePrompt`：层级展示 + 禁止只返回分组名
- 单元测试覆盖餐饮、交通、购物、收入等多分组 + 时段推断 + 兜底路径

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `ai-agent-platform`：parseAgent 全类目叶子优先 + 统一推断优先级
- `ai-conversational-actions`：记账 `categoryName` 须为叶子名（兜底路径除外）

## Impact

- **backend/**：`categoryMatcher.ts`、`config/categories.ts`（关键词/时段配置中心化）、`parseAgent.ts`、`prompts/parse.ts`
- **frontend/**：无必须改动
- **database/**：无 schema 变更
