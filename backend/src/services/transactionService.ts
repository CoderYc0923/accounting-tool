/**
 * 账单写入服务 — 供 REST 路由与 AI 写 Tools 复用
 */
import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db.js';
import { indexTransactionById } from '../ai/ragIndexer.js';
import { addLearningRule } from './aiService.js';
import { extractLearnablePhrase } from '../ai/semantic/phraseExtractor.js';
import { maybeLearnSemanticPhrase } from '../ai/semantic/semanticLearning.js';
import type { MatchSource } from '../ai/langchain/categoryMatcher.js';
import type { SemanticLearnTrigger } from '../ai/semantic/types.js';

export interface CreateTransactionInput {
  amount: number;
  categoryId: string;
  type?: 'expense' | 'income';
  note?: string;
  transactionDate?: string;
  scope?: 'personal' | 'family';
  familyId?: string | null;
  imageUrl?: string | null;
  learnKeyword?: string;
  /** 语义学习：原始用户句 */
  sourceText?: string;
  categoryName?: string;
  parentCategoryName?: string;
  matchSource?: MatchSource;
  learnTrigger?: SemanticLearnTrigger;
}

export interface UpdateTransactionInput {
  amount?: number;
  categoryId?: string;
  type?: 'expense' | 'income';
  note?: string;
  transactionDate?: string;
  learnKeyword?: string;
}

export interface TransactionRow {
  id: string;
  amount: number;
  type: string;
  note: string;
  transaction_date: string;
  category_name?: string;
}

export async function createTransaction(userId: string, input: CreateTransactionInput) {
  const id = uuidv4();
  const transactionDate = input.transactionDate || new Date().toISOString().slice(0, 10);

  await query(
    `INSERT INTO transactions (id, user_id, family_id, category_id, amount, type, scope, note, image_url, transaction_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      userId,
      input.familyId || null,
      input.categoryId,
      input.amount,
      input.type || 'expense',
      input.scope || 'personal',
      input.note || '',
      input.imageUrl || null,
      transactionDate,
    ],
  );

  const phrase =
    extractLearnablePhrase(input.sourceText ?? input.note ?? '', input.note) ??
    (input.learnKeyword ? extractLearnablePhrase(input.learnKeyword, input.learnKeyword) : null);

  if (input.learnTrigger && input.categoryName) {
    maybeLearnSemanticPhrase({
      userId,
      text: input.sourceText ?? input.note ?? phrase ?? '',
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      parentCategoryName: input.parentCategoryName,
      matchSource: input.matchSource,
      trigger: input.learnTrigger,
      note: input.note,
    });
  } else if (phrase && input.categoryId) {
    await addLearningRule(userId, phrase, input.categoryId);
  }

  indexTransactionById(id).catch(() => {});
  return { id, transactionDate };
}

export async function findTransactionById(userId: string, id: string): Promise<TransactionRow | null> {
  const rows = await query<
    Array<{
      id: string;
      amount: number;
      type: string;
      note: string;
      transaction_date: string;
      category_name: string;
      user_id: string;
    }>
  >(
    `SELECT t.id, t.amount, t.type, t.note, t.transaction_date, c.name AS category_name, t.user_id
     FROM transactions t
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.id = ? AND t.deleted_at IS NULL`,
    [id],
  );
  const row = rows[0];
  if (!row || row.user_id !== userId) return null;
  return row;
}

export async function searchTransactions(
  userId: string,
  hint: string,
  limit = 5,
): Promise<TransactionRow[]> {
  const like = `%${hint}%`;
  return query<TransactionRow[]>(
    `SELECT t.id, t.amount, t.type, t.note, t.transaction_date, c.name AS category_name
     FROM transactions t
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.deleted_at IS NULL
       AND (t.note LIKE ? OR c.name LIKE ? OR CAST(t.amount AS CHAR) LIKE ?)
     ORDER BY t.transaction_date DESC, t.created_at DESC
     LIMIT ?`,
    [userId, like, like, like, limit],
  );
}

export async function updateTransaction(userId: string, id: string, input: UpdateTransactionInput) {
  const existing = await query<
    Array<{ user_id: string; note: string; category_id: string }>
  >('SELECT user_id, note, category_id FROM transactions WHERE id = ? AND deleted_at IS NULL', [id]);

  if (existing.length === 0 || existing[0].user_id !== userId) {
    throw new Error('账单不存在');
  }

  await query(
    `UPDATE transactions SET amount = COALESCE(?, amount), category_id = COALESCE(?, category_id),
     type = COALESCE(?, type), note = COALESCE(?, note),
     transaction_date = COALESCE(?, transaction_date) WHERE id = ?`,
    [input.amount, input.categoryId, input.type, input.note, input.transactionDate, id],
  );

  if (input.learnKeyword && input.categoryId) {
    await addLearningRule(userId, input.learnKeyword, input.categoryId);
  } else if (input.categoryId && input.categoryId !== existing[0].category_id) {
    const keyword = input.note || existing[0].note;
    if (keyword) await addLearningRule(userId, keyword.slice(0, 20), input.categoryId);
  }

  indexTransactionById(id).catch(() => {});
}

export async function deleteTransaction(userId: string, id: string) {
  const existing = await query<Array<{ user_id: string }>>(
    'SELECT user_id FROM transactions WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  if (existing.length === 0 || existing[0].user_id !== userId) {
    throw new Error('账单不存在');
  }
  await query('UPDATE transactions SET deleted_at = NOW() WHERE id = ?', [id]);
}
