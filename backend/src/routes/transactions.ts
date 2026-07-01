import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { parseTransactionText, addLearningRule } from '../services/aiService.js';

const router = Router();

router.post('/parse', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ message: '请输入记账文本' });
    const result = await parseTransactionText(req.userId!, text);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate, categoryId, type, keyword, scope } = req.query;
    let sql = `
      SELECT t.*, c.name as category_name, c.icon as category_icon, c.color as category_color
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.deleted_at IS NULL AND (t.user_id = ? OR (t.scope = 'family' AND t.family_id IN (
        SELECT family_id FROM family_members WHERE user_id = ?
      )))
    `;
    const params: unknown[] = [req.userId, req.userId];

    if (startDate) {
      sql += ' AND t.transaction_date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      sql += ' AND t.transaction_date <= ?';
      params.push(endDate);
    }
    if (categoryId) {
      sql += ' AND t.category_id = ?';
      params.push(categoryId);
    }
    if (type) {
      sql += ' AND t.type = ?';
      params.push(type);
    }
    if (scope) {
      sql += ' AND t.scope = ?';
      params.push(scope);
    }
    if (keyword) {
      sql += ' AND t.note LIKE ?';
      params.push(`%${keyword}%`);
    }

    sql += ' ORDER BY t.transaction_date DESC, t.created_at DESC LIMIT 200';

    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const {
      amount,
      categoryId,
      type,
      note,
      transactionDate,
      scope,
      familyId,
      imageUrl,
      learnKeyword,
    } = req.body;

    if (!amount || !categoryId) {
      return res.status(400).json({ message: '金额和类目不能为空' });
    }

    const id = uuidv4();
    await query(
      `INSERT INTO transactions (id, user_id, family_id, category_id, amount, type, scope, note, image_url, transaction_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.userId,
        familyId || null,
        categoryId,
        amount,
        type || 'expense',
        scope || 'personal',
        note || '',
        imageUrl || null,
        transactionDate || new Date().toISOString().slice(0, 10),
      ]
    );

    if (learnKeyword && categoryId) {
      await addLearningRule(req.userId!, learnKeyword, categoryId);
    }

    res.json({ id, message: '记账成功' });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const { amount, categoryId, type, note, transactionDate, learnKeyword } = req.body;

    const existing = await query<{ user_id: string; note: string; category_id: string }[]>(
      'SELECT user_id, note, category_id FROM transactions WHERE id = ? AND deleted_at IS NULL',
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ message: '账单不存在' });
    }
    if (existing[0].user_id !== req.userId) {
      return res.status(403).json({ message: '无权修改' });
    }

    await query(
      `UPDATE transactions SET amount = COALESCE(?, amount), category_id = COALESCE(?, category_id),
       type = COALESCE(?, type), note = COALESCE(?, note),
       transaction_date = COALESCE(?, transaction_date) WHERE id = ?`,
      [amount, categoryId, type, note, transactionDate, id]
    );

    if (learnKeyword && categoryId) {
      await addLearningRule(req.userId!, learnKeyword, categoryId);
    } else if (categoryId && categoryId !== existing[0].category_id) {
      const keyword = note || existing[0].note;
      if (keyword) await addLearningRule(req.userId!, keyword.slice(0, 20), categoryId);
    }

    res.json({ message: '更新成功' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const existing = await query<{ user_id: string }[]>(
      'SELECT user_id FROM transactions WHERE id = ?',
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ message: '账单不存在' });
    }
    if (existing[0].user_id !== req.userId) {
      return res.status(403).json({ message: '无权删除' });
    }
    await query('UPDATE transactions SET deleted_at = NOW() WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/restore', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    await query(
      'UPDATE transactions SET deleted_at = NULL WHERE id = ? AND user_id = ?',
      [id, req.userId]
    );
    res.json({ message: '恢复成功' });
  } catch (err) {
    next(err);
  }
});

export default router;
