/**
 * 消费报告解读 Prompt — ChatPromptTemplate
 * 职责：将 SQL 统计数据转为可读 narrative
 * Agent 链路：Orchestrator → reportAgent → 本模板
 */
import { ChatPromptTemplate } from '@langchain/core/prompts';

export const reportPrompt = ChatPromptTemplate.fromMessages([
  [
    'system',
    `你是消费分析顾问。根据以下统计数据撰写简短中文解读（200字以内），指出亮点、风险与可执行建议。
不要编造数据中不存在的数字。

统计周期：{period}（{startDate} 至 {endDate}）
总支出：¥{totalExpense}
总收入：¥{totalIncome}
储蓄率：{savingsRate}%
TOP 类目：{topCategories}
异常消费：{unreasonable}`,
  ],
  ['human', '请生成消费报告解读。'],
]);
