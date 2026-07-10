/**

 * 报表、仪表盘、备份（挂载于 /api/reports）。

 * 聚合 SQL 统计 + aiService 风险/消费报告。

 * 安全约定：所有 query() 调用使用 ? 参数化，禁止拼接用户输入。

 */

import { Router } from 'express';

import { query } from '../config/db.js';

import { authMiddleware, AuthRequest } from '../middleware/auth.js';

import { analyzeBudgetRisk, generateConsumptionReport } from '../services/aiService.js';

import { monthDateRange } from '../utils/dateRange.js';



const router = Router();



router.get('/dashboard', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const now = new Date();

    const today = now.toISOString().slice(0, 10);

    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const { start: monthStart, end: monthEnd } = monthDateRange(month);

    const userId = req.userId!;



    const [users, todayStats, monthStats, categoryBreakdown, recentTrend] = await Promise.all([

      query<{ monthly_budget: number; nickname: string }[]>(

        'SELECT monthly_budget, nickname FROM users WHERE id = ?',

        [userId]

      ),

      query<{ expense: number; income: number }[]>(

        `SELECT

          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense,

          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income

         FROM transactions WHERE user_id = ? AND deleted_at IS NULL AND transaction_date = ?`,

        [userId, today]

      ),

      query<{ expense: number; income: number }[]>(

        `SELECT

          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense,

          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income

         FROM transactions WHERE user_id = ? AND deleted_at IS NULL

         AND transaction_date >= ? AND transaction_date < ?`,

        [userId, monthStart, monthEnd]

      ),

      query(

        `SELECT c.name, c.icon, c.color, SUM(t.amount) as total FROM transactions t

         JOIN categories c ON t.category_id = c.id

         WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL

         AND t.transaction_date >= ? AND t.transaction_date < ?

         GROUP BY c.id, c.name, c.icon, c.color ORDER BY total DESC LIMIT 6`,

        [userId, monthStart, monthEnd]

      ),

      query(

        `SELECT transaction_date as date,

          SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense

         FROM transactions WHERE user_id = ? AND deleted_at IS NULL

         AND transaction_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)

         GROUP BY transaction_date ORDER BY transaction_date`,

        [userId]

      ),

    ]);



    const risk = await analyzeBudgetRisk(userId);

    const budget = Number(users[0]?.monthly_budget || 0);

    const monthExpense = Number(monthStats[0]?.expense || 0);



    res.json({

      nickname: users[0]?.nickname,

      today: {

        expense: Number(todayStats[0]?.expense || 0),

        income: Number(todayStats[0]?.income || 0),

      },

      month: {

        expense: monthExpense,

        income: Number(monthStats[0]?.income || 0),

        budget,

        budgetRemaining: budget - monthExpense,

        budgetUsage: budget > 0 ? ((monthExpense / budget) * 100).toFixed(1) : '0',

      },

      categoryBreakdown,

      recentTrend,

      risk,

    });

  } catch (err) {

    next(err);

  }

});



router.get('/charts', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const { period = 'month' } = req.query;

    const now = new Date();

    let startDate: string;

    const endDate = now.toISOString().slice(0, 10);



    switch (period) {

      case 'week': {

        const d = new Date(now);

        d.setDate(d.getDate() - 7);

        startDate = d.toISOString().slice(0, 10);

        break;

      }

      case 'year':

        startDate = `${now.getFullYear()}-01-01`;

        break;

      default:

        startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

    }



    const userId = req.userId!;



    const [pieData, barData, lineData, topTransactions] = await Promise.all([

      query(

        `SELECT c.name, c.color, c.icon, SUM(t.amount) as value FROM transactions t

         JOIN categories c ON t.category_id = c.id

         WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL

         AND t.transaction_date BETWEEN ? AND ?

         GROUP BY c.id, c.name, c.color, c.icon ORDER BY value DESC`,

        [userId, startDate, endDate]

      ),

      query(

        `SELECT transaction_date as date,

          SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense,

          SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income

         FROM transactions WHERE user_id = ? AND deleted_at IS NULL

         AND transaction_date BETWEEN ? AND ?

         GROUP BY transaction_date ORDER BY transaction_date`,

        [userId, startDate, endDate]

      ),

      query(

        `SELECT DATE_FORMAT(transaction_date, '%Y-%m') as month, SUM(amount) as total

         FROM transactions WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL

         AND transaction_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)

         GROUP BY DATE_FORMAT(transaction_date, '%Y-%m') ORDER BY month`,

        [userId]

      ),

      query(

        `SELECT t.*, c.name as category_name, c.icon as category_icon FROM transactions t

         JOIN categories c ON t.category_id = c.id

         WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL

         AND t.transaction_date BETWEEN ? AND ?

         ORDER BY t.amount DESC LIMIT 10`,

        [userId, startDate, endDate]

      ),

    ]);



    res.json({ pieData, barData, lineData, topTransactions, startDate, endDate });

  } catch (err) {

    next(err);

  }

});



router.get('/ai-report', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const period = (req.query.period as string) || 'month';

    const report = await generateConsumptionReport(req.userId!, period);

    res.json(report);

  } catch (err) {

    next(err);

  }

});



router.get('/risk', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const risk = await analyzeBudgetRisk(req.userId!);

    res.json(risk);

  } catch (err) {

    next(err);

  }

});



router.post('/backup', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const userId = req.userId!;

    const [transactions, categories, rules] = await Promise.all([

      query(

        'SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC',

        [userId]

      ),

      query('SELECT * FROM categories WHERE user_id = ?', [userId]),

      query('SELECT * FROM ai_learning_rules WHERE user_id = ?', [userId]),

    ]);



    const data = JSON.stringify({ transactions, categories, rules, backupAt: new Date().toISOString() });

    const { v4: uuidv4 } = await import('uuid');

    const id = uuidv4();

    await query('INSERT INTO backups (id, user_id, data_json) VALUES (?, ?, ?)', [

      id,

      userId,

      data,

    ]);



    res.json({ id, data: JSON.parse(data), message: '备份成功' });

  } catch (err) {

    next(err);

  }

});



router.get('/backups', authMiddleware, async (req: AuthRequest, res, next) => {

  try {

    const rows = await query(

      'SELECT id, created_at FROM backups WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',

      [req.userId]

    );

    res.json(rows);

  } catch (err) {

    next(err);

  }

});



export default router;

