/**
 * getMonthlySpendingSummary Tool — LangChain DynamicStructuredTool
 * 职责：按任意时间范围汇总支出/收入（服务端算日期 + SQL 聚合）
 * Agent 链路：chatAgent → LLM 选参数 → 本 Tool 算区间 → 返回 total
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { query } from '../../../config/db.js';
import {
  RELATIVE_PERIOD_TOOL_DESC,
  resolveSpendingPeriod,
  type RelativePeriod,
} from '../../../utils/spendingPeriod.js';

const relativePeriodSchema = z.enum([
  'today',
  'yesterday',
  'this_week',
  'last_week',
  'week_before_last',
  'last_7_days',
  'last_30_days',
  'this_month',
  'last_month',
  'this_year',
  'last_year',
]);

export interface FetchMonthlySpendingParams {
  relativePeriod?: RelativePeriod;
  month?: string;
  year?: string;
  startDate?: string;
  endDate?: string;
  type?: 'expense' | 'income' | 'both';
}

export type SpendingSummaryResult =
  | {
      period: string;
      start: string;
      endExclusive: string;
      type: 'expense' | 'income';
      total: number;
      transactionCount: number;
    }
  | {
      period: string;
      start: string;
      endExclusive: string;
      type: 'both';
      expense: { total: number; transactionCount: number };
      income: { total: number; transactionCount: number };
    };

const schema = z.object({
  relativePeriod: relativePeriodSchema
    .optional()
    .describe(RELATIVE_PERIOD_TOOL_DESC),
  month: z.string().optional().describe('自然月 YYYY-MM，如 2025-06'),
  year: z.string().optional().describe('自然年 YYYY，如 2024（整年 1/1~12/31）'),
  startDate: z.string().optional().describe('自定义开始 YYYY-MM-DD，须与 endDate 成对'),
  endDate: z.string().optional().describe('自定义结束 YYYY-MM-DD（含当天）'),
  type: z
    .enum(['expense', 'income', 'both'])
    .optional()
    .default('expense')
    .describe('expense=支出, income=收入, both=同时返回'),
});

async function sumByType(
  userId: string,
  start: string,
  endExclusive: string,
  txType: 'expense' | 'income'
): Promise<{ total: number; transactionCount: number }> {
  const rows = await query<{ total: number; transactionCount: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS transactionCount
     FROM transactions
     WHERE user_id = ? AND type = ? AND deleted_at IS NULL
     AND transaction_date >= ? AND transaction_date < ?`,
    [userId, txType, start, endExclusive]
  );
  return {
    total: Number(rows[0]?.total ?? 0),
    transactionCount: Number(rows[0]?.transactionCount ?? 0),
  };
}

/** 共享 SQL 聚合（Tool 与 chatAgent 强制兜底共用） */
export async function fetchMonthlySpendingSummary(
  userId: string,
  params: FetchMonthlySpendingParams
): Promise<SpendingSummaryResult> {
  const { start, endExclusive, label } = resolveSpendingPeriod({
    relativePeriod: params.relativePeriod,
    month: params.month,
    year: params.year,
    startDate: params.startDate,
    endDate: params.endDate,
  });

  const txType = params.type ?? 'expense';

  if (txType === 'both') {
    const [expense, income] = await Promise.all([
      sumByType(userId, start, endExclusive, 'expense'),
      sumByType(userId, start, endExclusive, 'income'),
    ]);
    return { period: label, start, endExclusive, type: 'both', expense, income };
  }

  const summary = await sumByType(userId, start, endExclusive, txType);
  return {
    period: label,
    start,
    endExclusive,
    type: txType,
    total: summary.total,
    transactionCount: summary.transactionCount,
  };
}

export function createGetMonthlySpendingSummaryTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'get_monthly_spending_summary',
    description:
      '汇总任意时间段的支出/收入总额。支持 relativePeriod（今天/上周/近7天/今年等）、month、year、或 startDate+endDate。LLM 只需映射用户口语到参数，日期由服务端计算。禁止自行编造 total。',
    schema,
    func: async ({ relativePeriod, month, year, startDate, endDate, type }) => {
      const summary = await fetchMonthlySpendingSummary(userId, {
        relativePeriod: relativePeriod as RelativePeriod | undefined,
        month,
        year,
        startDate,
        endDate,
        type,
      });
      return JSON.stringify(summary);
    },
  });
}
