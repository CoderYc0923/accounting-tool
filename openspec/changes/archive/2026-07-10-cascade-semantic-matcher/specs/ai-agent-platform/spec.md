## MODIFIED Requirements

### Requirement: parseAgent 叶子类目优先与匹配优先级

parseAgent（及 `create_transaction`）SHALL 通过 `categoryMatcher` 将文本分类到**最具体的二级叶子类目**。匹配 SHALL 遵循固定优先级：**学习规则 > 二级叶子（关键词 / 时段推断 / 文本包含）> SemanticMatcher 语义相似度（L2）> LLM 结构化解析（L3）> 一级分组缩小范围后再匹配子叶 > 系统默认叶子兜底**；当一级分组存在子叶时，MUST NOT 将 `category_id` 指向一级分组行。全部分组（餐饮、交通、购物、居住、娱乐、医疗、人情、收入）SHALL 在配置中具备叶子关键词；支持时段推断的叶子 SHALL 配置 `timeWindows`。L2 语义命中时 `matchSource` SHALL 为 `semantic_embedding`，且 MUST NOT 调用 LLM。L3 LLM 返回结果时，若 L2 已尝试过，系统 MUST NOT 因 `isCategorySupportedByText` 关键词校验失败而否决合理 LLM 类目。

#### Scenario: 中午吃饭归类午餐

- **WHEN** 用户输入「今天中午吃饭 35」
- **THEN** `categoryName` SHALL 为「午餐」
- **AND** `matchLevel` SHALL 为叶子（二级）

#### Scenario: 通勤地铁

- **WHEN** 用户在早高峰时段输入「坐地铁 6 元」或文本含「地铁」
- **THEN** `categoryName` SHALL 为「地铁」而非「交通出行」

#### Scenario: 一级命中后消解到子叶

- **WHEN** 文本仅命中一级「交通出行」且含「滴滴」
- **THEN** 系统 SHALL 在该分组子叶中匹配
- **AND** `categoryName` SHALL 为「打车」

#### Scenario: 语义命中品牌餐饮

- **WHEN** 用户输入「今天吃肯德基花了100」且关键词未命中
- **THEN** parseAgent SHALL 经 SemanticMatcher 将类目解析为餐饮叶子（如「晚餐」）
- **AND** `matchSource` SHALL 为 `semantic_embedding`
- **AND** MUST NOT 调用 LLM

#### Scenario: 无任何命中时叶子兜底

- **WHEN** 支出文本无法匹配任何关键词/时段/语义/LLM 子叶
- **THEN** 系统 SHALL 使用配置的默认支出叶子（如「日用品」）
- **AND** MUST NOT 使用一级分组 ID

#### Scenario: 用户自定义仅一级类目

- **WHEN** 用户自定义类目无 `parent_id` 子节点
- **THEN** 系统 MAY 使用该一级类目 ID 落库
