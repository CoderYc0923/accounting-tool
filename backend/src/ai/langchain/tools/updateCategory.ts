/**
 * update_category Tool
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { findUserCategoryByName, updateCategory } from '../../../services/categoryService.js';
import { toolResult } from '../../types/actionResults.js';

export function createUpdateCategoryTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'update_category',
    description: '修改用户自定义类目（系统类目不可改）。',
    schema: z.object({
      categoryName: z.string().describe('要修改的类目名称'),
      name: z.string().optional(),
      icon: z.string().optional(),
      color: z.string().optional(),
    }),
    func: async ({ categoryName, name, icon, color }) => {
      const cat = await findUserCategoryByName(userId, categoryName);
      if (!cat) {
        return toolResult({
          success: false,
          action: 'category_updated',
          error: `未找到类目「${categoryName}」`,
        });
      }
      if (cat.is_system) {
        return toolResult({
          success: false,
          action: 'category_updated',
          error: '系统类目不可修改',
        });
      }
      if (!name && !icon && !color) {
        return toolResult({
          success: false,
          action: 'category_updated',
          missing: ['name', 'icon', 'color'],
          error: '请说明要修改的内容',
        });
      }
      await updateCategory(userId, cat.id, { name, icon, color });
      return toolResult({
        success: true,
        action: 'category_updated',
        data: { categoryName, name, icon, color },
      });
    },
  });
}
