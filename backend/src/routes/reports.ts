import { Router } from 'express';
import { query } from '../config/db.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { analyzeBudgetRisk, generateConsumptionReport } from '../services/aiService.js';

const router = Router();

router.get('/dashboard', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const users = await query<{ monthly_budget: number; nickname: string }[]>(
      'SELECT monthly_budget, nickname FROM users WHERE id = ?',
      [req.userId]
    );

    const todayStats = await query<{ expense: number; income: number }[]>(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income
       FROM transactions WHERE user_id = ? AND deleted_at IS NULL AND transaction_date = ?`,
      [req.userId, today]
    );

    const monthStats = await query<{ expense: number; income: number }[]>(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income
       FROM transactions WHERE user_id = ? AND deleted_at IS NULL
       AND DATE_FORMAT(transaction_date, '%Y-%m') = ?`,
      [req.userId, month]
    );

    const categoryBreakdown = await query(
      `SELECT c.name, c.icon, c.color, SUM(t.amount) as total FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
       AND DATE_FORMAT(t.transaction_date, '%Y-%m') = ?
       GROUP BY c.id, c.name, c.icon, c.color ORDER BY total DESC LIMIT 6`,
      [req.userId, month]
    );

    const recentTrend = await query(
      `SELECT transaction_date as date,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense
       FROM transactions WHERE user_id = ? AND deleted_at IS NULL
       AND transaction_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
       GROUP BY transaction_date ORDER BY transaction_date`,
      [req.userId]
    );

    const risk = await analyzeBudgetRisk(req.userId!);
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

    const pieData = await query(
      `SELECT c.name, c.color, c.icon, SUM(t.amount) as value FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
       AND t.transaction_date BETWEEN ? AND ?
       GROUP BY c.id, c.name, c.color, c.icon ORDER BY value DESC`,
      [req.userId, startDate, endDate]
    );

    const barData = await query(
      `SELECT transaction_date as date,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense,
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income
       FROM transactions WHERE user_id = ? AND deleted_at IS NULL
       AND transaction_date BETWEEN ? AND ?
       GROUP BY transaction_date ORDER BY transaction_date`,
      [req.userId, startDate, endDate]
    );

    const lineData = await query(
      `SELECT DATE_FORMAT(transaction_date, '%Y-%m') as month, SUM(amount) as total
       FROM transactions WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
       AND transaction_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(transaction_date, '%Y-%m') ORDER BY month`,
      [req.userId]
    );

    const topTransactions = await query(
      `SELECT t.*, c.name as category_name, c.icon as category_icon FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
       AND t.transaction_date BETWEEN ? AND ?
       ORDER BY t.amount DESC LIMIT 10`,
      [req.userId, startDate, endDate]
    );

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
    const transactions = await query(
      'SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC',
      [req.userId]
    );
    const categories = await query(
      'SELECT * FROM categories WHERE user_id = ?',
      [req.userId]
    );
    const rules = await query(
      'SELECT * FROM ai_learning_rules WHERE user_id = ?',
      [req.userId]
    );

    const data = JSON.stringify({ transactions, categories, rules, backupAt: new Date().toISOString() });
    const { v4: uuidv4 } = await import('uuid');
    const id = uuidv4();
    await query('INSERT INTO backups (id, user_id, data_json) VALUES (?, ?, ?)', [
      id,
      req.userId,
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
