/**
 * set_category_budget Tool
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { resolveCategoryIdByName, setCategoryBudget } from '../../../services/budgetService.js';
import { toolResult } from '../../types/actionResults.js';

export function createSetCategoryBudgetTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'set_category_budget',
    description: '设置某类目的月度预算。categoryName 为类目名称，如「餐饮」。',
    schema: z.object({
      categoryName: z.string().describe('类目名称'),
      amount: z.number().positive().describe('该类目月度预算（元）'),
    }),
    func: async ({ categoryName, amount }) => {
      const category = await resolveCategoryIdByName(userId, categoryName);
      if (!category) {
        return toolResult({
          success: false,
          action: 'budget_set',
          error: `未找到类目「${categoryName}」`,
        });
      }
      await setCategoryBudget(userId, category.id, amount);
      return toolResult({
        success: true,
        action: 'budget_set',
        data: { kind: 'category', categoryName: category.name, amount },
      });
    },
  });
}
