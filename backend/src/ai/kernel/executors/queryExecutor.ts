/**
 * QueryExecutor — 确定性查账 SQL 聚合
 */
import type { SpendingQueryIntent } from '../../langchain/spendingQueryIntent.js';
import {
  fetchMonthlySpendingSummary,
  type FetchMonthlySpendingParams,
} from '../../langchain/tools/getMonthlySpendingSummary.js';
import { formatSpendingSummaryReply } from '../../langchain/spendingQueryReply.js';
import { evaluateReadGate } from '../gates/readActionGate.js';
import type { ExecutionResult } from '../types.js';

function intentToParams(intent: SpendingQueryIntent): FetchMonthlySpendingParams {
  return {
    relativePeriod: intent.relativePeriod,
    month: intent.month,
    year: intent.year,
    type: intent.type,
  };
}

export async function executeSpendingQuery(
  userId: string,
  intent: SpendingQueryIntent
): Promise<ExecutionResult> {
  evaluateReadGate();
  const summary = await fetchMonthlySpendingSummary(userId, intentToParams(intent));
  const reply = formatSpendingSummaryReply(summary);

  return {
    success: true,
    gateDecision: 'executed',
    data: {
      total: summary.type === 'both' ? summary.expense.total : summary.total,
      period: summary.period,
      transactionCount:
        summary.type === 'both' ? summary.expense.transactionCount : summary.transactionCount,
    },
    meta: { spendingSummaryReply: reply },
  };
}
