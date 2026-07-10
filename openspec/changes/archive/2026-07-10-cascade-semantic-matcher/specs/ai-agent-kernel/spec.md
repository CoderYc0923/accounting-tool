## MODIFIED Requirements

### Requirement: WriteActionGate 记账 Preview 策略 B

WriteActionGate 对记账（record）SHALL 按以下条件决策：

- `amount <= 0` → slot_fill，missing 含 `amount`
- `matchSource === 'default_leaf'` → preview
- Router confidence 为 medium → preview
- 用户 Profile `ai_always_confirm_record` 为 true → preview
- 删改类写操作 → 始终 preview
- `matchSource === 'semantic_embedding'` 且语义分数 ≥ 配置阈值 → executed 直接落库
- 其余高置信（如 leaf_keyword）→ executed 直接落库

#### Scenario: 模糊支出 preview

- **WHEN** 用户发送「吃饭 35」且 parse 结果为 default_leaf
- **THEN** Gate SHALL 返回 preview
- **AND** MUST NOT INSERT 直至用户确认

#### Scenario: 明确支出直接落库

- **WHEN** 用户发送「昨天晚上花了 50 吃饭」且 parse 为晚餐 leaf
- **THEN** Gate SHALL 返回 executed
- **AND** 系统 SHALL 直接 INSERT

#### Scenario: 语义命中餐饮直接落库

- **WHEN** 用户发送「今天吃肯德基花了100」且 parse 结果为 `semantic_embedding` 命中「晚餐」且分数 ≥ 阈值
- **THEN** Gate SHALL 返回 executed
- **AND** 系统 SHALL 直接 INSERT 至晚餐叶子类目

## ADDED Requirements

### Requirement: IntentRouter 语义边界增强（P2）

IntentRouter SHALL 在 L1 规则对意图分类不确定时（如 general、record/query 边界）调用 `SemanticMatcher.matchIntent` 进行 L2 语义纠正。L1 高置信 intent（destructive、budget、confirm、明确 record/query）MUST NOT 调用 L2。

#### Scenario: L1 明确记账不调用语义意图

- **WHEN** 用户发送「昨天发工资 5000」
- **THEN** Router SHALL 输出 `record` confidence high
- **AND** MUST NOT 调用 SemanticMatcher.matchIntent

#### Scenario: L2 纠正查账边界句

- **WHEN** 用户发送「吃饭花了多少」且 L1 输出 general 或 ambiguous
- **THEN** Router SHALL 在 L2 后输出 `spending_query`
- **AND** QueryExecutor SHALL 处理该请求
