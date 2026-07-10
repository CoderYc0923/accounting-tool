/**
 * join_family Tool
 *
 * 必填字段与 FamilyView 手动加入对齐：inviteCode 必填。
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { joinFamily } from '../../../services/familyService.js';
import { toolResult } from '../../types/actionResults.js';

export function createJoinFamilyTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'join_family',
    description: '凭邀请码加入家庭群组。',
    schema: z.object({
      inviteCode: z.string().optional().describe('家庭邀请码'),
    }),
    func: async ({ inviteCode }) => {
      if (!inviteCode?.trim()) {
        return toolResult({
          success: false,
          action: 'family_joined',
          missing: ['inviteCode'],
          error: '请提供邀请码',
        });
      }
      try {
        const result = await joinFamily(userId, inviteCode.trim());
        return toolResult({
          success: true,
          action: 'family_joined',
          data: result,
        });
      } catch (err) {
        return toolResult({
          success: false,
          action: 'family_joined',
          error: err instanceof Error ? err.message : '加入失败',
        });
      }
    },
  });
}
