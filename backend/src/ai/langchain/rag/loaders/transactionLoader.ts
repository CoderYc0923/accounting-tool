/**
 * 交易 Document Loader — RAG 数据源
 * 职责：将账单记录转为 LangChain Document
 * RAG 链路：本模块 → Splitter → Embedding → Chroma
 */
import type { Document } from '@langchain/core/documents';
import prisma from '../../../../config/db.js';

export interface TransactionDocInput {
  id: string;
  user_id: string;
  userId?: string;
  amount: number | string;
  type: string;
  note: string | null;
  category_name?: string;
  categoryName?: string;
  transaction_date: Date | string;
  transactionDate?: string;
}

export interface TransactionDocInputCamel {
  id: string;
  userId: string;
  amount: number;
  type: string;
  note: string | null;
  categoryName: string;
  transactionDate: string;
}

/** 单条交易转 Document（camelCase 输入） */
export function transactionToDocument(tx: TransactionDocInputCamel): Document {
  const content = [
    `日期：${tx.transactionDate}`,
    `类型：${tx.type === 'income' ? '收入' : '支出'}`,
    `类目：${tx.categoryName}`,
    `金额：¥${tx.amount}`,
    tx.note ? `备注：${tx.note}` : '',
  ]
    .filter(Boolean)
    .join('，');

  return {
    pageContent: content,
    metadata: {
      userId: tx.userId,
      type: 'transaction',
      transactionId: tx.id,
      date: tx.transactionDate,
    },
  };
}

/** 兼容 indexing.ts 的 SQL 行格式 */
export function transactionToDoc(row: TransactionDocInput): Document {
  const userId = row.userId ?? row.user_id;
  const categoryName = row.categoryName ?? row.category_name ?? '未知';
  const dateRaw = row.transactionDate ?? row.transaction_date;
  const transactionDate =
    dateRaw instanceof Date
      ? dateRaw.toISOString().slice(0, 10)
      : String(dateRaw).slice(0, 10);

  return transactionToDocument({
    id: row.id,
    userId,
    amount: Number(row.amount),
    type: row.type,
    note: row.note,
    categoryName,
    transactionDate,
  });
}

/** 从数据库加载用户全部交易为 Document 列表 */
export async function loadUserTransactions(userId: string): Promise<Document[]> {
  const rows = await prisma.transactions.findMany({
    where: { user_id: userId, deleted_at: null },
    include: { categories: { select: { name: true } } },
    orderBy: { transaction_date: 'desc' },
  });

  return rows.map((t) =>
    transactionToDocument({
      id: t.id,
      userId: t.user_id,
      amount: Number(t.amount),
      type: t.type ?? 'expense',
      note: t.note,
      categoryName: t.categories.name,
      transactionDate:
        t.transaction_date instanceof Date
          ? t.transaction_date.toISOString().slice(0, 10)
          : String(t.transaction_date).slice(0, 10),
    })
  );
}

/** 按交易 ID 加载单条 */
export async function loadTransactionById(
  userId: string,
  transactionId: string
): Promise<Document | null> {
  const t = await prisma.transactions.findFirst({
    where: { id: transactionId, user_id: userId, deleted_at: null },
    include: { categories: { select: { name: true } } },
  });
  if (!t) return null;
  return transactionToDocument({
    id: t.id,
    userId: t.user_id,
    amount: Number(t.amount),
    type: t.type ?? 'expense',
    note: t.note,
    categoryName: t.categories.name,
    transactionDate:
      t.transaction_date instanceof Date
        ? t.transaction_date.toISOString().slice(0, 10)
        : String(t.transaction_date).slice(0, 10),
  });
}
