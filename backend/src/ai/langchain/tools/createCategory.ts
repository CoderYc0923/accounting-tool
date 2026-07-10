/**
 * create_category Tool — 支持槽位填充
 *
 * 必填字段与 CategoriesView 手动创建对齐：name、type 必填。
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { createCategory } from '../../../services/categoryService.js';
import { toolResult } from '../../types/actionResults.js';

export function createCreateCategoryTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'create_category',
    description: '创建用户自定义记账类目。name 必填；type 为 expense 或 income。',
    schema: z.object({
      name: z.string().optional().describe('类目名称'),
      type: z.enum(['expense', 'income']).optional().describe('支出或收入'),
      icon: z.string().optional().describe('图标 emoji'),
      color: z.string().optional().describe('颜色，如 #FF0000 或 红色'),
    }),
    func: async ({ name, type, icon, color }) => {
      const missing: string[] = [];
      if (!name?.trim()) missing.push('name');
      if (!type) missing.push('type');
      if (missing.length > 0) {
        return toolResult({
          success: false,
          action: 'category_created',
          missing,
          error: '请补充类目信息',
        });
      }

      const created = await createCategory(userId, {
        name: name!.trim(),
        type,
        icon,
        color: color?.startsWith('#') ? color : color ? '#36B37E' : undefined,
      });

      return toolResult({
        success: true,
        action: 'category_created',
        data: created,
      });
    },
  });
}
