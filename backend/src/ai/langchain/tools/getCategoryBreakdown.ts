/**
 * getCategoryBreakdown Tool — LangChain DynamicStructuredTool
 * 职责：按类目汇总支出/收入排名（时间范围与 spending summary 一致）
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

const schema = z.object({
  relativePeriod: relativePeriodSchema.optional().describe(RELATIVE_PERIOD_TOOL_DESC),
  month: z.string().optional().describe('自然月 YYYY-MM'),
  year: z.string().optional().describe('自然年 YYYY'),
  startDate: z.string().optional().describe('自定义开始 YYYY-MM-DD'),
  endDate: z.string().optional().describe('自定义结束 YYYY-MM-DD'),
  type: z.enum(['expense', 'income']).optional().default('expense'),
  limit: z.number().int().min(1).max(20).optional().default(10),
});

export function createGetCategoryBreakdownTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'get_category_breakdown',
    description:
      '按类目汇总指定时间段的支出/收入排名，含 grandTotal。支持 relativePeriod/month/year/日期段。用于「上周什么花最多」「今年餐饮占比」。',
    schema,
    func: async ({ relativePeriod, month, year, startDate, endDate, type, limit }) => {
      const { start, endExclusive, label } = resolveSpendingPeriod({
        relativePeriod: relativePeriod as RelativePeriod | undefined,
        month,
        year,
        startDate,
        endDate,
      });

      const rows = await query<{ name: string; total: number; icon: string | null }[]>(
        `SELECT c.name, c.icon, SUM(t.amount) AS total
         FROM transactions t
         JOIN categories c ON t.category_id = c.id
         WHERE t.user_id = ? AND t.type = ? AND t.deleted_at IS NULL
         AND t.transaction_date >= ? AND t.transaction_date < ?
         GROUP BY c.id, c.name, c.icon
         ORDER BY total DESC
         LIMIT ?`,
        [userId, type ?? 'expense', start, endExclusive, limit ?? 10]
      );

      const grandTotal = rows.reduce((sum, r) => sum + Number(r.total), 0);
      return JSON.stringify({
        period: label,
        type: type ?? 'expense',
        categories: rows.map((r) => ({
          name: r.name,
          icon: r.icon,
          total: Number(r.total),
          percent: grandTotal > 0 ? ((Number(r.total) / grandTotal) * 100).toFixed(1) : '0',
        })),
        grandTotal,
      });
    },
  });
}
