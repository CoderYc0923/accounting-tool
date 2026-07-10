/**
 * 查账聚合结果 → 用户可读回复（强制兜底路径）
 */
import type { SpendingSummaryResult } from './tools/getMonthlySpendingSummary.js';

export function formatSpendingSummaryReply(summary: SpendingSummaryResult): string {
  if (summary.type === 'both') {
    const { expense, income } = summary;
    const expensePart =
      expense.transactionCount === 0
        ? '支出 0 元'
        : `支出 ${expense.total} 元（${expense.transactionCount} 笔）`;
    const incomePart =
      income.transactionCount === 0
        ? '收入 0 元'
        : `收入 ${income.total} 元（${income.transactionCount} 笔）`;
    return `${summary.period}您的${expensePart}，${incomePart}。`;
  }

  const label = summary.type === 'income' ? '收入' : '支出';
  if (summary.total === 0 && summary.transactionCount === 0) {
    return `${summary.period}您还没有${label}记录，总${label}为 0 元。`;
  }
  return `${summary.period}您的总${label}为 ${summary.total} 元（共 ${summary.transactionCount} 笔）。`;
}
