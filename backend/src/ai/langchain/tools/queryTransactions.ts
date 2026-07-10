/**
 * queryTransactions Tool — LangChain DynamicStructuredTool
 * 职责：按日期/类目/类型查询用户账单（参数化 SQL，userId 闭包隔离）
 * Agent 链路：chatAgent → SQL Tools → 本工具
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { query } from '../../../config/db.js';

const schema = z.object({
  startDate: z.string().optional().describe('开始日期 YYYY-MM-DD'),
  endDate: z.string().optional().describe('结束日期 YYYY-MM-DD'),
  type: z.enum(['expense', 'income', 'all']).optional().default('all'),
  categoryName: z.string().optional().describe('类目名称模糊匹配'),
  keyword: z.string().optional().describe('备注关键词'),
  limit: z.number().int().min(1).max(50).optional().default(20),
});

export function createQueryTransactionsTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'query_transactions',
    description:
      '查询账单明细列表（最多 50 条），支持日期、类目、备注筛选。仅用于「列几笔账」「最近消费记录」；月度/历史总额 MUST 用 get_monthly_spending_summary，类目排名用 get_category_breakdown。',
    schema,
    func: async ({ startDate, endDate, type, categoryName, keyword, limit }) => {
      const conditions = ['t.user_id = ?', 't.deleted_at IS NULL'];
      const params: unknown[] = [userId];

      if (startDate) {
        conditions.push('t.transaction_date >= ?');
        params.push(startDate);
      }
      if (endDate) {
        conditions.push('t.transaction_date <= ?');
        params.push(endDate);
      }
      if (type && type !== 'all') {
        conditions.push('t.type = ?');
        params.push(type);
      }
      if (categoryName) {
        conditions.push('c.name LIKE ?');
        params.push(`%${categoryName}%`);
      }
      if (keyword) {
        conditions.push('t.note LIKE ?');
        params.push(`%${keyword}%`);
      }

      const sql = `
        SELECT t.id, t.amount, t.type, t.note, t.transaction_date, c.name AS category_name
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE ${conditions.join(' AND ')}
        ORDER BY t.transaction_date DESC
        LIMIT ?`;
      params.push(limit ?? 20);

      const rows = await query<
        {
          id: string;
          amount: number;
          type: string;
          note: string | null;
          transaction_date: Date;
          category_name: string;
        }[]
      >(sql, params);

      return JSON.stringify(
        rows.map((r) => ({
          id: r.id,
          amount: Number(r.amount),
          type: r.type,
          note: r.note,
          date: r.transaction_date instanceof Date
            ? r.transaction_date.toISOString().slice(0, 10)
            : String(r.transaction_date).slice(0, 10),
          category: r.category_name,
        }))
      );
    },
  });
}
