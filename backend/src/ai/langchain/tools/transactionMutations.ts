/**
 * update_transaction / delete_transaction Tools — 预览确认
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import {
  deleteTransaction,
  findTransactionById,
  searchTransactions,
  updateTransaction,
} from '../../../services/transactionService.js';
import { toolResult } from '../../types/actionResults.js';

export function createUpdateTransactionTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'update_transaction',
    description: '修改账单。未 confirmed 时返回预览；用户确认后传 confirmed=true。',
    schema: z.object({
      transactionId: z.string().uuid().optional(),
      searchHint: z.string().optional().describe('按备注/类目/金额搜索定位账单'),
      amount: z.number().positive().optional(),
      note: z.string().optional(),
      confirmed: z.boolean().optional().default(false),
    }),
    func: async ({ transactionId, searchHint, amount, note, confirmed }) => {
      let targetId = transactionId;
      if (!targetId && searchHint) {
        const matches = await searchTransactions(userId, searchHint, 3);
        if (matches.length === 0) {
          return toolResult({
            success: false,
            action: 'transaction_updated',
            error: '未找到匹配的账单',
          });
        }
        if (matches.length > 1) {
          return toolResult({
            success: false,
            action: 'transaction_updated',
            preview: { candidates: matches },
            error: '找到多笔账单，请指定更具体的信息',
          });
        }
        targetId = matches[0].id;
      }
      if (!targetId) {
        return toolResult({
          success: false,
          action: 'transaction_updated',
          missing: ['transactionId', 'searchHint'],
          error: '请说明要修改哪笔账单',
        });
      }

      const existing = await findTransactionById(userId, targetId);
      if (!existing) {
        return toolResult({ success: false, action: 'transaction_updated', error: '账单不存在' });
      }

      if (!confirmed) {
        return toolResult({
          success: false,
          action: 'transaction_updated',
          preview: {
            id: existing.id,
            amount: existing.amount,
            categoryName: existing.category_name,
            note: existing.note,
            transactionDate: existing.transaction_date,
            newAmount: amount,
            newNote: note,
          },
          error: 'awaiting_confirmation',
        });
      }

      await updateTransaction(userId, targetId, { amount, note });
      return toolResult({
        success: true,
        action: 'transaction_updated',
        data: { id: targetId, amount, note },
      });
    },
  });
}

export function createDeleteTransactionTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'delete_transaction',
    description: '软删除账单。未 confirmed 时返回预览；用户确认后传 confirmed=true。',
    schema: z.object({
      transactionId: z.string().uuid().optional(),
      searchHint: z.string().optional(),
      confirmed: z.boolean().optional().default(false),
    }),
    func: async ({ transactionId, searchHint, confirmed }) => {
      let targetId = transactionId;
      if (!targetId && searchHint) {
        const matches = await searchTransactions(userId, searchHint, 3);
        if (matches.length === 0) {
          return toolResult({
            success: false,
            action: 'transaction_deleted',
            error: '未找到匹配的账单',
          });
        }
        if (matches.length > 1) {
          return toolResult({
            success: false,
            action: 'transaction_deleted',
            preview: { candidates: matches },
            error: '找到多笔账单，请指定更具体的信息',
          });
        }
        targetId = matches[0].id;
      }
      if (!targetId) {
        return toolResult({
          success: false,
          action: 'transaction_deleted',
          missing: ['transactionId', 'searchHint'],
          error: '请说明要删除哪笔账单',
        });
      }

      const existing = await findTransactionById(userId, targetId);
      if (!existing) {
        return toolResult({ success: false, action: 'transaction_deleted', error: '账单不存在' });
      }

      if (!confirmed) {
        return toolResult({
          success: false,
          action: 'transaction_deleted',
          preview: {
            id: existing.id,
            amount: existing.amount,
            categoryName: existing.category_name,
            note: existing.note,
            transactionDate: existing.transaction_date,
          },
          error: 'awaiting_confirmation',
        });
      }

      await deleteTransaction(userId, targetId);
      return toolResult({
        success: true,
        action: 'transaction_deleted',
        data: { id: targetId },
      });
    },
  });
}
