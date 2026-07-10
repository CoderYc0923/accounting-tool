/**
 * 消费报告 SQL 聚合（纯数据，不含 LLM narrative）
 */
import { query } from '../config/db.js';

export interface ConsumptionReportData {
  period: string;
  startDate: string;
  endDate: string;
  totalExpense: number;
  totalIncome: number;
  savingsRate: string;
  topCategories: {
    name: string;
    icon: string;
    total: number;
    percentage: string;
  }[];
  unreasonable: { type: string; description: string; amount: number }[];
  suggestions: string[];
}

export async function buildConsumptionReportData(
  userId: string,
  period: string,
): Promise<ConsumptionReportData> {
  const now = new Date();
  let startDate: string;
  const endDate = now.toISOString().slice(0, 10);

  switch (period) {
    case 'day':
      startDate = endDate;
      break;
    case 'week': {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      startDate = d.toISOString().slice(0, 10);
      break;
    }
    case 'quarter': {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 3);
      startDate = d.toISOString().slice(0, 10);
      break;
    }
    case 'year':
      startDate = `${now.getFullYear()}-01-01`;
      break;
    default:
      startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  }

  const expenses = await query<{ total: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
     WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
     AND transaction_date BETWEEN ? AND ?`,
    [userId, startDate, endDate],
  );
  const income = await query<{ total: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
     WHERE user_id = ? AND type = 'income' AND deleted_at IS NULL
     AND transaction_date BETWEEN ? AND ?`,
    [userId, startDate, endDate],
  );

  const topCategories = await query<{ name: string; total: number; icon: string }[]>(
    `SELECT c.name, c.icon, SUM(t.amount) as total FROM transactions t
     JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
     AND transaction_date BETWEEN ? AND ?
     GROUP BY c.id, c.name, c.icon ORDER BY total DESC LIMIT 5`,
    [userId, startDate, endDate],
  );

  const totalExpense = Number(expenses[0]?.total || 0);
  const totalIncome = Number(income[0]?.total || 0);

  const unreasonable: { type: string; description: string; amount: number }[] = [];

  const frequentSmall = await query<{ note: string; cnt: number; total: number }[]>(
    `SELECT note, COUNT(*) as cnt, SUM(amount) as total FROM transactions
     WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
     AND transaction_date BETWEEN ? AND ? AND amount < 50
     GROUP BY note HAVING cnt >= 5 ORDER BY cnt DESC LIMIT 3`,
    [userId, startDate, endDate],
  );
  for (const item of frequentSmall) {
    unreasonable.push({
      type: '高频小额',
      description: `「${item.note}」本期消费 ${item.cnt} 次，共 ¥${item.total}`,
      amount: Number(item.total),
    });
  }

  const savingsRate =
    totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome * 100).toFixed(1) : '0';

  return {
    period,
    startDate,
    endDate,
    totalExpense,
    totalIncome,
    savingsRate,
    topCategories: topCategories.map((c) => ({
      ...c,
      total: Number(c.total),
      percentage: totalExpense > 0 ? ((Number(c.total) / totalExpense) * 100).toFixed(1) : '0',
    })),
    unreasonable,
    suggestions: [
      totalExpense > totalIncome ? '本月支出超过收入，建议削减非必要消费' : '收支平衡良好',
      topCategories[0] ? `${topCategories[0].name} 是最大支出项，可考虑优化` : '',
    ].filter(Boolean),
  };
}
