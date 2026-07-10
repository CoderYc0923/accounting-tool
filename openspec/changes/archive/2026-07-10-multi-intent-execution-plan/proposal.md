## Why

用户一句话包含多个操作（多笔记账、记账+查账、记账+建议等）时，当前 Pipeline 将整句判为单笔 `record` 并交给 `parseAgent`，导致金额/类目错误。现有多意图拆句仅在 `general+low` 时触发，无法覆盖最常见的「记账+记账」场景。

## What Changes

- 引入 **IntentPlanner 主路径**：`buildExecutionPlan()` → `ExecutionPlan[]`（规则分段优先，LLM 拆句兜底）
- **非阻塞顺序执行**：`executePlan()` 按步执行；前序成功不因后序失败回滚
- **部分失败追问**：N 段中末段未识别时，已识别段照常执行并回复追问
- **Preview 策略 A**：高置信写操作先落库；仅最后一笔不确定挂 `pending`
- 移除「仅 general+low 才拆句」限制；段间继承日期/主题上下文
- 增强 `responseComposer` 多段结果拼接

## Capabilities

### New Capabilities

- `ai-multi-intent-planning`：Segmenter、ExecutionPlan、Planner 兜底链、executePlan 非阻塞语义

### Modified Capabilities

- `ai-agent-kernel`：Planner 主路径、多段执行、preview 策略 A、Composer 多段回复
- `ai-agent-platform`：Pipeline 编排改为 Plan → Execute
- `ai-memory-context-pipeline`：Plan 阶段消费 ResolvedContext 段间继承

## Impact

- **backend/**：`pipeline/planner/*`、`pipeline/index.ts`、`kernel/planner/intentPlanner.ts`、`kernel/composer/responseComposer.ts`、测试
- **frontend/**：无 API 契约变更；`actionResults` 可能含多笔
- **database/**：无结构变更
