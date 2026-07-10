/**
 * delete_category / remove_family_member Tools — 预览确认
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { query } from '../../../config/db.js';
import {
  deleteCategory,
  findUserCategoryByName,
} from '../../../services/categoryService.js';
import {
  findFamilyMemberByNickname,
  removeFamilyMember,
} from '../../../services/familyService.js';
import { toolResult } from '../../types/actionResults.js';

export function createDeleteCategoryTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'delete_category',
    description: '删除用户自定义类目（系统类目不可删）。需 confirmed=true 确认。',
    schema: z.object({
      categoryName: z.string().describe('类目名称'),
      confirmed: z.boolean().optional().default(false),
    }),
    func: async ({ categoryName, confirmed }) => {
      const cat = await findUserCategoryByName(userId, categoryName);
      if (!cat) {
        return toolResult({
          success: false,
          action: 'category_deleted',
          error: `未找到类目「${categoryName}」`,
        });
      }
      if (cat.is_system) {
        return toolResult({
          success: false,
          action: 'category_deleted',
          error: '系统类目不可删除',
        });
      }
      if (cat.user_id !== userId) {
        return toolResult({
          success: false,
          action: 'category_deleted',
          error: '只能删除自己创建的类目',
        });
      }

      if (!confirmed) {
        return toolResult({
          success: false,
          action: 'category_deleted',
          preview: { id: cat.id, name: cat.name },
          error: 'awaiting_confirmation',
        });
      }

      await deleteCategory(userId, cat.id);
      return toolResult({
        success: true,
        action: 'category_deleted',
        data: { name: cat.name },
      });
    },
  });
}

export function createRemoveFamilyMemberTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'remove_family_member',
    description: '管理员移除家庭成员。需 confirmed=true 确认。',
    schema: z.object({
      familyId: z.string().uuid().optional(),
      memberNickname: z.string().optional(),
      confirmed: z.boolean().optional().default(false),
    }),
    func: async ({ familyId, memberNickname, confirmed }) => {
      if (!familyId) {
        const families = await query<Array<{ id: string; name: string }>>(
          `SELECT f.id, f.name FROM families f
           JOIN family_members fm ON f.id = fm.family_id
           WHERE fm.user_id = ? AND fm.role = 'admin'`,
          [userId],
        );
        if (families.length === 1) familyId = families[0].id;
        else if (families.length === 0) {
          return toolResult({
            success: false,
            action: 'family_member_removed',
            error: '您不是任何家庭的管理员',
          });
        } else {
          return toolResult({
            success: false,
            action: 'family_member_removed',
            preview: { families },
            error: '您管理多个家庭，请指定 familyId',
          });
        }
      }

      if (!memberNickname?.trim()) {
        return toolResult({
          success: false,
          action: 'family_member_removed',
          missing: ['memberNickname'],
          error: '请提供要移除的成员昵称',
        });
      }

      const members = await findFamilyMemberByNickname(familyId!, memberNickname);
      if (members.length === 0) {
        return toolResult({
          success: false,
          action: 'family_member_removed',
          error: `未找到成员「${memberNickname}」`,
        });
      }
      if (members.length > 1) {
        return toolResult({
          success: false,
          action: 'family_member_removed',
          preview: { candidates: members },
          error: '找到多个匹配成员，请更具体',
        });
      }

      const target = members[0];
      if (!confirmed) {
        return toolResult({
          success: false,
          action: 'family_member_removed',
          preview: { familyId, userId: target.user_id, nickname: target.nickname },
          error: 'awaiting_confirmation',
        });
      }

      const result = await removeFamilyMember(userId, familyId!, target.user_id);
      return toolResult({
        success: true,
        action: 'family_member_removed',
        data: result,
      });
    },
  });
}
