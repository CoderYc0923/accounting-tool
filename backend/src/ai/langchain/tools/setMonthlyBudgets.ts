/**
 * set_monthly_budgets Tool — 批量设置总预算与多类目预算
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { setMonthlyBudgets } from '../../../services/budgetService.js';
import { toolResult } from '../../types/actionResults.js';

export function createSetMonthlyBudgetsTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'set_monthly_budgets',
    description:
      '一次性设置月度总预算和多个类目预算。当用户在同一条消息中描述总预算及多个类目金额时 MUST 优先使用本 Tool，禁止多次调用 set_category_budget。',
    schema: z.object({
      totalAmount: z.number().positive().optional().describe('月度总预算（元）'),
      categoryBudgets: z
        .array(
          z.object({
            categoryName: z.string().describe('类目名称'),
            amount: z.number().positive().describe('该类目预算（元）'),
          }),
        )
        .optional()
        .describe('各类目预算列表'),
      month: z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .optional()
        .describe('月份 YYYY-MM，默认当月'),
    }),
    func: async ({ totalAmount, categoryBudgets, month }) => {
      if (!totalAmount && (!categoryBudgets || categoryBudgets.length === 0)) {
        return toolResult({
          success: false,
          action: 'budget_applied',
          missing: ['totalAmount', 'categoryBudgets'],
          error: '请提供总预算或类目预算列表',
        });
      }

      const result = await setMonthlyBudgets(userId, {
        totalAmount,
        categoryBudgets,
        month,
      });

      if (
        !totalAmount &&
        result.appliedCategories.length === 0 &&
        result.failedCategories.length > 0
      ) {
        return toolResult({
          success: false,
          action: 'budget_applied',
          error: '所有类目均未能匹配，请确认类目名称',
          data: result as unknown as Record<string, unknown>,
        });
      }

      return toolResult({
        success: true,
        action: 'budget_applied',
        data: result as unknown as Record<string, unknown>,
      });
    },
  });
}
