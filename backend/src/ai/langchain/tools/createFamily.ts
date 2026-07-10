/**
 * create_family Tool
 *
 * 必填字段与 FamilyView 手动创建对齐：name 必填（AI 路径不得静默默认「我的家庭」）。
 * join_family 必填 inviteCode — 见 joinFamily.ts
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { createFamily } from '../../../services/familyService.js';
import { toolResult } from '../../types/actionResults.js';

export function createCreateFamilyTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'create_family',
    description: '创建家庭群组，返回邀请码供成员加入。name 必填。',
    schema: z.object({
      name: z.string().optional().describe('家庭名称（必填）'),
      monthlyBudget: z.number().min(0).optional().describe('家庭月度预算'),
    }),
    func: async ({ name, monthlyBudget }) => {
      if (!name?.trim()) {
        return toolResult({
          success: false,
          action: 'family_created',
          missing: ['name'],
          error: '请提供家庭名称',
        });
      }

      const result = await createFamily(userId, { name: name.trim(), monthlyBudget });
      return toolResult({
        success: true,
        action: 'family_created',
        data: result,
      });
    },
  });
}
