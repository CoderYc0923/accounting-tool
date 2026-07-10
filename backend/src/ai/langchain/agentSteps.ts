/**
 * Agent intermediateSteps 解析辅助
 */
import type { SpendingSummaryResult } from './tools/getMonthlySpendingSummary.js';

const AGGREGATION_TOOL_NAMES = new Set([
  'get_monthly_spending_summary',
  'get_budget_status',
  'get_category_breakdown',
]);

export interface AgentIntermediateStep {
  action?: { tool?: string };
  observation?: unknown;
}

/** 是否已调用 SQL 聚合类 Tool */
export function stepsUsedAggregationTool(steps: AgentIntermediateStep[] | undefined): boolean {
  if (!steps?.length) return false;
  return steps.some((step) => {
    const tool = step.action?.tool;
    return Boolean(tool && AGGREGATION_TOOL_NAMES.has(tool));
  });
}

/** 从 get_monthly_spending_summary 的 observation 解析结果 */
export function extractMonthlySummaryFromSteps(
  steps: AgentIntermediateStep[] | undefined
): SpendingSummaryResult | null {
  if (!steps?.length) return null;

  for (const step of steps) {
    if (step.action?.tool !== 'get_monthly_spending_summary') continue;
    const parsed = parseSummaryObservation(step.observation);
    if (parsed) return parsed;
  }
  return null;
}

function parseSummaryObservation(raw: unknown): SpendingSummaryResult | null {
  if (typeof raw !== 'string') return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (typeof data.period !== 'string') return null;

    if (data.type === 'both' && data.expense && data.income) {
      const expense = data.expense as { total: number; transactionCount: number };
      const income = data.income as { total: number; transactionCount: number };
      return {
        period: data.period,
        start: String(data.start ?? ''),
        endExclusive: String(data.endExclusive ?? ''),
        type: 'both',
        expense: {
          total: Number(expense.total ?? 0),
          transactionCount: Number(expense.transactionCount ?? 0),
        },
        income: {
          total: Number(income.total ?? 0),
          transactionCount: Number(income.transactionCount ?? 0),
        },
      };
    }

    return {
      period: data.period,
      start: String(data.start ?? ''),
      endExclusive: String(data.endExclusive ?? ''),
      type: (data.type as 'expense' | 'income') ?? 'expense',
      total: Number(data.total ?? 0),
      transactionCount: Number(data.transactionCount ?? 0),
    };
  } catch {
    return null;
  }
}

/** LLM 回复是否声称无支出/0 元 */
export function replyClaimsZeroSpending(reply: string): boolean {
  return /0\s*元|零元|没有.*支出|还没有.*支出|无记录|无消费|未发生任何支出/.test(reply);
}
