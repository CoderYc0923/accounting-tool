/**
 * listCategories Tool — LangChain DynamicStructuredTool
 * 职责：列出用户可用记账类目（系统 + 自定义）
 * Agent 链路：chatAgent → SQL Tools → 本工具
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import prisma from '../../../config/db.js';

const schema = z.object({
  type: z.enum(['expense', 'income', 'all']).optional().default('all'),
});

export function createListCategoriesTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'list_categories',
    description: '列出用户可用的记账类目名称与类型。',
    schema,
    func: async ({ type }) => {
      const categories = await prisma.categories.findMany({
        where: {
          OR: [{ is_system: true }, { user_id: userId }],
          ...(type && type !== 'all' ? { type } : {}),
        },
        select: { id: true, name: true, type: true, parent_id: true },
        orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
      });
      return JSON.stringify(categories);
    },
  });
}
