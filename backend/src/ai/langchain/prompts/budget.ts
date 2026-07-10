/**
 * 预算建议 Prompt — ChatPromptTemplate
 * 职责：基于历史消费生成结构化预算调整建议
 * Agent 链路：Orchestrator → budgetAgent → 本模板
 */
import { ChatPromptTemplate } from '@langchain/core/prompts';

export const budgetPrompt = ChatPromptTemplate.fromMessages([
  [
    'system',
    `你是预算规划顾问。根据用户消费数据给出下个月预算建议。
返回 JSON 数组，每项格式：
{{"categoryName":"类目名","suggestedAmount":数字,"reason":"理由","adoptable":true或false}}
另附 summary 字段一句话总结。

当前月度总预算：¥{monthlyBudget}
本月已支出：¥{totalSpent}
预测月末支出：¥{predictedTotal}
风险等级：{riskLevel}
TOP 支出类目：{topCategories}
{format_instructions}`,
  ],
  ['human', '请给出预算优化建议。'],
]);
