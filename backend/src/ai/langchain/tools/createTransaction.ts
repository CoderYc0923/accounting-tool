/**
 * create_transaction Tool — 自然语言记账并写入数据库
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { runParseAgent } from '../agents/parseAgent.js';
import { createTransaction } from '../../../services/transactionService.js';
import { toolResult } from '../../types/actionResults.js';

export function createCreateTransactionTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'create_transaction',
    description:
      '将用户陈述的消费或收入记入账单。当用户描述花了多少钱、买了什么时使用。必须传入完整描述文本。',
    schema: z.object({
      text: z.string().describe('用户描述消费的原文，如「今天中饭7元」'),
    }),
    func: async ({ text }) => {
      const parsed = await runParseAgent(userId, text);

      if (parsed.amount <= 0) {
        return toolResult({
          success: false,
          action: 'transaction_created',
          missing: ['amount'],
          error: '无法识别金额，请补充具体金额',
        });
      }
      if (!parsed.categoryId) {
        return toolResult({
          success: false,
          action: 'transaction_created',
          missing: ['category'],
          error: '无法识别类目，请补充消费类型',
        });
      }

      const { id } = await createTransaction(userId, {
        amount: parsed.amount,
        categoryId: parsed.categoryId,
        type: parsed.type,
        note: parsed.note,
        transactionDate: parsed.transactionDate,
        learnKeyword: parsed.note?.slice(0, 20) || undefined,
      });

      return toolResult({
        success: true,
        action: 'transaction_created',
        data: {
          id,
          amount: parsed.amount,
          categoryName: parsed.categoryName,
          transactionDate: parsed.transactionDate,
          type: parsed.type,
          note: parsed.note,
        },
      });
    },
  });
}
