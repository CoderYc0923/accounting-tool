/**
 * getBudgetStatus Tool — LangChain DynamicStructuredTool
 * 职责：查询用户当月预算使用与超支风险
 * Agent 链路：chatAgent → SQL Tools → 本工具
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { query } from '../../../config/db.js';
import { monthDateRange } from '../../../utils/dateRange.js';

const schema = z.object({
  month: z
    .string()
    .optional()
    .describe('月份 YYYY-MM，默认当月'),
});

export function createGetBudgetStatusTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'get_budget_status',
    description:
      '获取指定月份预算总额、已支出 totalSpent、剩余额度与使用比例。用于「还剩多少预算」「超支了吗」；若仅问某月总支出且无预算语境，优先 get_monthly_spending_summary。',
    schema,
    func: async ({ month }) => {
      const now = new Date();
      const targetMonth =
        month ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const { start, end } = monthDateRange(targetMonth);

      const users = await query<{ monthly_budget: number }[]>(
        'SELECT monthly_budget FROM users WHERE id = ?',
        [userId]
      );
      const budget = Number(users[0]?.monthly_budget ?? 0);

      const spent = await query<{ total: number }[]>(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
         WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
         AND transaction_date >= ? AND transaction_date < ?`,
        [userId, start, end]
      );
      const totalSpent = Number(spent[0]?.total ?? 0);
      const remaining = budget - totalSpent;
      const usageRatio = budget > 0 ? (totalSpent / budget) * 100 : 0;

      return JSON.stringify({
        month: targetMonth,
        budget,
        totalSpent,
        remaining,
        usagePercent: usageRatio.toFixed(1),
        status:
          budget <= 0
            ? '未设置预算'
            : totalSpent >= budget
              ? '已超支'
              : usageRatio > 80
                ? '接近上限'
                : '正常',
      });
    },
  });
}
