/**

 * 账单 CRUD 与 AI 文本解析（挂载于 /api/transactions）。

 * 可见范围：本人账单 + 所在家庭的 family scope 账单。

 * 删除为软删除（deleted_at）；支持恢复。

 */

import { Router } from 'express';

import { v4 as uuidv4 } from 'uuid';

import { query } from '../config/db.js';

import { authMiddleware, AuthRequest } from '../middleware/auth.js';

import { idParamSchema } from '../schemas/common.js';

import {

  createTransactionBodySchema,

  parseTextBodySchema,

  transactionListQuerySchema,

  updateTransactionBodySchema,

} from '../schemas/transactions.js';

import { validateBody, validateParams, validateQuery } from '../schemas/validate.js';

import { parseTransactionText, addLearningRule } from '../services/aiService.js';
import { createTransaction } from '../services/transactionService.js';
import { indexTransactionById } from '../ai/ragIndexer.js';



const router = Router();



router.post('/parse', authMiddleware, validateBody(parseTextBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { text } = req.body;

    const result = await parseTransactionText(req.userId!, text);

    res.json(result);

  } catch (err) {

    next(err);

  }

});



/** GET / — 分页列表，支持日期/类目/类型/关键词筛选 */

router.get('/', authMiddleware, validateQuery(transactionListQuerySchema), async (req: AuthRequest, res, next) => {

  try {

    const { page, pageSize, startDate, endDate, categoryId, type, keyword, scope } = req.query as unknown as {
      page: number;
      pageSize: number;
      startDate?: string;
      endDate?: string;
      categoryId?: string;
      type?: string;
      keyword?: string;
      scope?: string;
    };



    const baseWhere = `

      FROM transactions t

      JOIN categories c ON t.category_id = c.id

      WHERE t.deleted_at IS NULL AND (t.user_id = ? OR (t.scope = 'family' AND t.family_id IN (

        SELECT family_id FROM family_members WHERE user_id = ?

      )))

    `;

    const params: unknown[] = [req.userId, req.userId];

    let filterSql = '';



    if (startDate) {

      filterSql += ' AND t.transaction_date >= ?';

      params.push(startDate);

    }

    if (endDate) {

      filterSql += ' AND t.transaction_date <= ?';

      params.push(endDate);

    }

    if (categoryId) {

      filterSql += ' AND t.category_id = ?';

      params.push(categoryId);

    }

    if (type) {

      filterSql += ' AND t.type = ?';

      params.push(type);

    }

    if (scope) {

      filterSql += ' AND t.scope = ?';

      params.push(scope);

    }

    if (keyword) {

      filterSql += ' AND t.note LIKE ?';

      params.push(`%${keyword}%`);

    }



    const countRows = await query<{ total: number }[]>(

      `SELECT COUNT(*) as total ${baseWhere}${filterSql}`,

      params

    );

    const total = Number(countRows[0]?.total || 0);

    const offset = (page - 1) * pageSize;



    const rows = await query(

      `SELECT t.*, c.name as category_name, c.icon as category_icon, c.color as category_color

       ${baseWhere}${filterSql}

       ORDER BY t.transaction_date DESC, t.created_at DESC

       LIMIT ? OFFSET ?`,

      [...params, pageSize, offset]

    );



    res.json({ total, page, pageSize, data: rows });

  } catch (err) {

    next(err);

  }

});



router.post('/', authMiddleware, validateBody(createTransactionBodySchema), async (req: AuthRequest, res, next) => {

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

    const { id } = await createTransaction(req.userId!, {
      amount,
      categoryId,
      type,
      note,
      transactionDate,
      scope,
      familyId,
      imageUrl,
      learnKeyword,
    });

    res.json({ id, message: '记账成功' });

  } catch (err) {

    next(err);

  }

});



router.put('/:id', authMiddleware, validateParams(idParamSchema), validateBody(updateTransactionBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { id } = req.params;

    const { amount, categoryId, type, note, transactionDate, learnKeyword } = req.body;



    const existing = await query<{ user_id: string; note: string; category_id: string }[]>(

      'SELECT user_id, note, category_id FROM transactions WHERE id = ? AND deleted_at IS NULL',

      [id]

    );

    if (existing.length === 0 || existing[0].user_id !== req.userId) {

      return res.status(404).json({ message: '账单不存在' });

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



    indexTransactionById(id).catch(() => {});

    res.json({ message: '更新成功' });

  } catch (err) {

    next(err);

  }

});



router.delete('/:id', authMiddleware, validateParams(idParamSchema), async (req: AuthRequest, res, next) => {

  try {

    const { id } = req.params;

    const existing = await query<{ user_id: string }[]>(

      'SELECT user_id FROM transactions WHERE id = ? AND deleted_at IS NULL',

      [id]

    );

    if (existing.length === 0 || existing[0].user_id !== req.userId) {

      return res.status(404).json({ message: '账单不存在' });

    }

    await query('UPDATE transactions SET deleted_at = NOW() WHERE id = ?', [id]);

    indexTransactionById(id).catch(() => {});

    res.json({ message: '删除成功' });

  } catch (err) {

    next(err);

  }

});



router.post('/:id/restore', authMiddleware, validateParams(idParamSchema), async (req: AuthRequest, res, next) => {

  try {

    const { id } = req.params;

    const existing = await query<{ id: string }[]>(

      'SELECT id FROM transactions WHERE id = ? AND user_id = ?',

      [id, req.userId]

    );

    if (existing.length === 0) {

      return res.status(404).json({ message: '账单不存在' });

    }

    await query(

      'UPDATE transactions SET deleted_at = NULL WHERE id = ? AND user_id = ?',

      [id, req.userId]

    );

    indexTransactionById(id).catch(() => {});

    res.json({ message: '恢复成功' });

  } catch (err) {

    next(err);

  }

});



export default router;

