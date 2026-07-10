/**
 * apply_budget_suggestions Tool
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { applyBudgetSuggestions } from '../../../services/budgetService.js';
import { toolResult } from '../../types/actionResults.js';

export function createApplyBudgetSuggestionsTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'apply_budget_suggestions',
    description: '采纳 AI 预算建议并写入数据库。可设置总预算和各类目预算。',
    schema: z.object({
      totalAmount: z.number().positive().optional().describe('月度总预算'),
      categories: z
        .array(
          z.object({
            categoryName: z.string(),
            amount: z.number().positive(),
          }),
        )
        .optional()
        .describe('各类目预算列表'),
    }),
    func: async ({ totalAmount, categories }) => {
      if (!totalAmount && (!categories || categories.length === 0)) {
        return toolResult({
          success: false,
          action: 'budget_applied',
          missing: ['totalAmount', 'categories'],
          error: '请提供总预算或类目预算列表',
        });
      }
      await applyBudgetSuggestions(userId, { totalAmount, categories });
      return toolResult({
        success: true,
        action: 'budget_applied',
        data: { totalAmount, categories },
      });
    },
  });
}
