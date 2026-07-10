/**

 * 月度预算（挂载于 /api/budgets）。

 * 总预算存 users.monthly_budget；类目预算存 budgets 表，按 YYYY-MM 区分月份。

 */

import { Router } from 'express';

import { v4 as uuidv4 } from 'uuid';

import { query } from '../config/db.js';

import { authMiddleware, AuthRequest } from '../middleware/auth.js';

import {

  budgetMonthQuerySchema,

  setCategoryBudgetBodySchema,

  setTotalBudgetBodySchema,

} from '../schemas/budgets.js';

import { validateBody, validateQuery } from '../schemas/validate.js';

import { monthDateRange } from '../utils/dateRange.js';

import { setTotalBudget } from '../services/budgetService.js';



const router = Router();



function currentMonth() {

  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

}



router.get('/', authMiddleware, validateQuery(budgetMonthQuerySchema), async (req: AuthRequest, res, next) => {

  try {

    const month = (req.query.month as string | undefined) || currentMonth();

    const { start, end } = monthDateRange(month);



    const budgets = await query<Record<string, unknown>[]>(

      `SELECT b.*, c.name as category_name, c.icon as category_icon FROM budgets b

       LEFT JOIN categories c ON b.category_id = c.id

       WHERE b.user_id = ? AND b.month = ?`,

      [req.userId, month]

    );



    const spent = await query<{ category_id: string | null; total: number }[]>(

      `SELECT category_id, SUM(amount) as total FROM transactions

       WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL

       AND transaction_date >= ? AND transaction_date < ?

       GROUP BY category_id`,

      [req.userId, start, end]

    );



    const spentMap = new Map(spent.map((s) => [s.category_id, Number(s.total)]));



    const users = await query<{ monthly_budget: number }[]>(

      'SELECT monthly_budget FROM users WHERE id = ?',

      [req.userId]

    );

    const totalBudget = Number(users[0]?.monthly_budget || 0);

    const totalSpent = await query<{ total: number }[]>(

      `SELECT COALESCE(SUM(amount), 0) as total FROM transactions

       WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL

       AND transaction_date >= ? AND transaction_date < ?`,

      [req.userId, start, end]

    );



    res.json({

      month,

      totalBudget,

      totalSpent: Number(totalSpent[0]?.total || 0),

      categoryBudgets: budgets.map((b: Record<string, unknown>) => ({

        ...b,

        spent: spentMap.get(b.category_id as string | null) || 0,

      })),

    });

  } catch (err) {

    next(err);

  }

});



router.post('/total', authMiddleware, validateBody(setTotalBudgetBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { amount } = req.body;

    await setTotalBudget(req.userId!, amount);

    res.json({ message: '总预算设置成功' });

  } catch (err) {

    next(err);

  }

});



router.post('/category', authMiddleware, validateBody(setCategoryBudgetBodySchema), async (req: AuthRequest, res, next) => {

  try {

    const { categoryId, amount, month } = req.body;

    const m = month || currentMonth();



    const existing = await query<{ id: string }[]>(

      'SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND month = ?',

      [req.userId, categoryId, m]

    );



    if (existing.length > 0) {

      await query('UPDATE budgets SET amount = ? WHERE id = ?', [amount, existing[0].id]);

    } else {

      await query(

        'INSERT INTO budgets (id, user_id, category_id, amount, month) VALUES (?, ?, ?, ?, ?)',

        [uuidv4(), req.userId, categoryId, amount, m]

      );

    }

    res.json({ message: '类目预算设置成功' });

  } catch (err) {

    next(err);

  }

});



router.post('/reset', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const month = currentMonth();

    await query('DELETE FROM budgets WHERE user_id = ? AND month = ?', [req.userId, month]);

    res.json({ message: '预算已重置' });

  } catch (err) {

    next(err);

  }

});



export default router;

