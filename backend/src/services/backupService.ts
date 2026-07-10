/**
 * 数据备份服务
 */
import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db.js';

export async function createBackup(userId: string) {
  const [transactions, categories, rules] = await Promise.all([
    query('SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC', [userId]),
    query('SELECT * FROM categories WHERE user_id = ?', [userId]),
    query('SELECT * FROM ai_learning_rules WHERE user_id = ?', [userId]),
  ]);

  const data = JSON.stringify({
    transactions,
    categories,
    rules,
    backupAt: new Date().toISOString(),
  });

  const id = uuidv4();
  await query('INSERT INTO backups (id, user_id, data_json) VALUES (?, ?, ?)', [id, userId, data]);
  return { id, backupAt: new Date().toISOString() };
}
