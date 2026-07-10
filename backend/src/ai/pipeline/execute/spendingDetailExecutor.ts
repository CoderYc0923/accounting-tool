/**
 * spendingDetailExecutor — SQL 交易明细查询
 */
import { query } from '../../../config/db.js';
import { resolveSpendingPeriod } from '../../../utils/spendingPeriod.js';
import { evaluateReadGate } from '../../kernel/gates/readActionGate.js';
import type { ExecutionResult, SpendingDetailParams } from '../../kernel/types.js';

interface TransactionRow {
  id: string;
  amount: number;
  type: string;
  note: string | null;
  transaction_date: Date;
  category_name: string;
}

export async function executeSpendingDetail(
  userId: string,
  params: SpendingDetailParams
): Promise<ExecutionResult> {
  evaluateReadGate();

  const period = resolveSpendingPeriod({
    relativePeriod: params.relativePeriod,
    month: params.month,
    year: params.year,
  });

  const conditions = [
    't.user_id = ?',
    't.deleted_at IS NULL',
    't.transaction_date >= ?',
    't.transaction_date < ?',
  ];
  const sqlParams: unknown[] = [userId, period.start, period.endExclusive];

  if (params.type && params.type !== 'all') {
    conditions.push('t.type = ?');
    sqlParams.push(params.type);
  }
  if (params.categoryName) {
    conditions.push('c.name LIKE ?');
    sqlParams.push(`%${params.categoryName}%`);
  }

  const sql = `
    SELECT t.id, t.amount, t.type, t.note, t.transaction_date, c.name AS category_name
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    WHERE ${conditions.join(' AND ')}
    ORDER BY t.transaction_date DESC
    LIMIT 50`;

  const rows = await query<TransactionRow[]>(sql, sqlParams);

  const reply = formatDetailReply(period.label, params.categoryName, rows);

  return {
    success: true,
    gateDecision: 'executed',
    data: {
      count: rows.length,
      period: period.label,
      category: params.categoryName,
    },
    meta: { spendingDetailReply: reply },
  };
}

function formatDetailReply(
  periodLabel: string,
  categoryName: string | undefined,
  rows: TransactionRow[]
): string {
  const catLabel = categoryName ? `「${categoryName}」` : '';
  if (rows.length === 0) {
    return `${periodLabel}${catLabel}暂无账单明细。`;
  }

  const lines = rows.map((r, i) => {
    const date =
      r.transaction_date instanceof Date
        ? r.transaction_date.toISOString().slice(0, 10)
        : String(r.transaction_date).slice(0, 10);
    const note = r.note ? ` · ${r.note}` : '';
    return `${i + 1}. ${date} ¥${Number(r.amount)} · ${r.category_name}${note}`;
  });

  const header = `${periodLabel}${catLabel}共 ${rows.length} 笔：`;
  return [header, ...lines].join('\n');
}
