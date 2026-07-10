/**
 * set_total_budget Tool
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { setTotalBudget } from '../../../services/budgetService.js';
import { toolResult } from '../../types/actionResults.js';

export function createSetTotalBudgetTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'set_total_budget',
    description: '设置用户月度总预算金额。',
    schema: z.object({
      amount: z.number().positive().describe('月度总预算金额（元）'),
    }),
    func: async ({ amount }) => {
      await setTotalBudget(userId, amount);
      return toolResult({
        success: true,
        action: 'budget_set',
        data: { kind: 'total', amount },
      });
    },
  });
}
