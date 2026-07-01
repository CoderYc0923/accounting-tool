import prisma, { query } from '../config/db.js';
import { CATEGORY_KEYWORDS } from '../config/categories.js';

interface CategoryRow {
  id: string;
  name: string;
  parent_id: string | null;
  type: 'expense' | 'income' | null;
}

interface ParsedTransaction {
  amount: number;
  type: 'expense' | 'income';
  categoryId: string | null;
  categoryName: string;
  note: string;
  transactionDate: string;
}

function extractAmount(text: string): { amount: number; note: string } {
  const patterns = [
    /(\d+(?:\.\d{1,2})?)\s*元/,
    /¥\s*(\d+(?:\.\d{1,2})?)/,
    /(\d+(?:\.\d{1,2})?)\s*(?:块|块钱)/,
    /^(\d+(?:\.\d{1,2})?)$/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      return {
        amount: parseFloat(m[1]),
        note: text.replace(m[0], '').trim(),
      };
    }
  }
  const numMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
  if (numMatch) {
    return {
      amount: parseFloat(numMatch[1]),
      note: text.replace(numMatch[0], '').trim(),
    };
  }
  return { amount: 0, note: text };
}

function matchCategoryByKeywords(
  text: string,
  categories: CategoryRow[]
): CategoryRow | null {
  const lower = text.toLowerCase();
  for (const [catName, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw.toLowerCase()) || text.includes(kw))) {
      const found = categories.find((c) => c.name === catName);
      if (found) return found;
    }
  }
  for (const cat of categories) {
    if (text.includes(cat.name)) return cat;
  }
  return null;
}

async function matchLearningRule(
  userId: string,
  text: string
): Promise<CategoryRow | null> {
  const rules = await prisma.ai_learning_rules.findMany({
    where: { user_id: userId, enabled: true },
    orderBy: { hit_count: 'desc' },
    select: { keyword: true, category_id: true, id: true },
  });
  for (const rule of rules) {
    if (text.includes(rule.keyword)) {
      await prisma.ai_learning_rules.update({
        where: { id: rule.id },
        data: { hit_count: { increment: 1 } },
      });
      const cat = await prisma.categories.findUnique({
        where: { id: rule.category_id },
        select: { id: true, name: true, parent_id: true, type: true },
      });
      return cat;
    }
  }
  return null;
}

async function callZhipuAI(text: string, categories: CategoryRow[]): Promise<string | null> {
  const apiKey = process.env.ZHIPU_API_KEY;
  if (!apiKey) return null;

  const catList = categories.map((c) => c.name).join('、');
  try {
    const res = await fetch(
      'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'glm-4-flash',
          messages: [
            {
              role: 'system',
              content: `你是记账助手。从用户输入中提取：金额、类目（从以下选择：${catList}）、类型(expense/income)。只返回JSON：{"amount":数字,"categoryName":"类目名","type":"expense或income","note":"备注"}`,
            },
            { role: 'user', content: text },
          ],
          temperature: 0.1,
        }),
      }
    );
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return jsonMatch ? jsonMatch[0] : null;
  } catch {
    return null;
  }
}

export async function parseTransactionText(
  userId: string,
  text: string
): Promise<ParsedTransaction> {
  const today = new Date().toISOString().slice(0, 10);
  const categories = await prisma.categories.findMany({
    where: { OR: [{ is_system: true }, { user_id: userId }] },
    select: { id: true, name: true, parent_id: true, type: true },
  });

  const learned = await matchLearningRule(userId, text);
  if (learned) {
    const { amount, note } = extractAmount(text);
    return {
      amount,
      type: learned.type || 'expense',
      categoryId: learned.id,
      categoryName: learned.name,
      note: note || text,
      transactionDate: today,
    };
  }

  const aiJson = await callZhipuAI(text, categories);
  if (aiJson) {
    try {
      const parsed = JSON.parse(aiJson) as {
        amount: number;
        categoryName: string;
        type: string;
        note: string;
      };
      const cat = categories.find((c) => c.name === parsed.categoryName);
      return {
        amount: parsed.amount || extractAmount(text).amount,
        type: (parsed.type as 'expense' | 'income') || 'expense',
        categoryId: cat?.id || null,
        categoryName: parsed.categoryName || '其他',
        note: parsed.note || text,
        transactionDate: today,
      };
    } catch {
      /* fall through */
    }
  }

  const { amount, note } = extractAmount(text);
  const matched = matchCategoryByKeywords(text, categories);
  const isIncome = /工资|收入|到账|兼职|理财/.test(text);

  return {
    amount,
    type: isIncome ? 'income' : 'expense',
    categoryId: matched?.id || categories.find((c) => c.name === '日用品')?.id || null,
    categoryName: matched?.name || '其他',
    note: note || text,
    transactionDate: today,
  };
}

export async function addLearningRule(
  userId: string,
  keyword: string,
  categoryId: string
) {
  const existing = await prisma.ai_learning_rules.findFirst({
    where: { user_id: userId, keyword },
    select: { id: true },
  });
  if (existing) {
    await prisma.ai_learning_rules.update({
      where: { id: existing.id },
      data: { category_id: categoryId, enabled: true },
    });
  } else {
    const { v4: uuidv4 } = await import('uuid');
    await prisma.ai_learning_rules.create({
      data: { id: uuidv4(), user_id: userId, keyword, category_id: categoryId },
    });
  }
}

interface RiskResult {
  level: 'normal' | 'warning' | 'danger';
  message: string;
  predictedTotal: number;
  budgetRemaining: number;
  suggestions: string[];
}

export async function analyzeBudgetRisk(userId: string): Promise<RiskResult> {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const users = await query<{ monthly_budget: number }[]>(
    'SELECT monthly_budget FROM users WHERE id = ?',
    [userId]
  );
  const budget = Number(users[0]?.monthly_budget || 0);

  const spent = await query<{ total: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
     WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
     AND DATE_FORMAT(transaction_date, '%Y-%m') = ?`,
    [userId, month]
  );
  const totalSpent = Number(spent[0]?.total || 0);

  const dailyAvg = totalSpent / dayOfMonth;
  const predictedTotal = dailyAvg * daysInMonth;
  const budgetRemaining = budget - totalSpent;

  let level: RiskResult['level'] = 'normal';
  let message = '消费节奏平稳，无超支风险';
  const suggestions: string[] = [];

  if (budget <= 0) {
    return {
      level: 'normal',
      message: '请先设置月度预算',
      predictedTotal,
      budgetRemaining: 0,
      suggestions: ['前往预算设置页配置月度总预算'],
    };
  }

  const usageRatio = totalSpent / budget;
  const timeRatio = dayOfMonth / daysInMonth;

  if (usageRatio >= 1) {
    level = 'danger';
    message = '已超出月度预算，请立即控制消费';
    suggestions.push('暂停非必要消费', '检查高支出类目并削减');
  } else if (usageRatio > timeRatio * 1.2 || predictedTotal > budget * 1.1) {
    level = 'warning';
    message = '当前消费过快，月末可能超支';
    suggestions.push('减少外卖和奶茶消费', '延迟非紧急购物');
  }

  const topCategories = await query<{ name: string; total: number }[]>(
    `SELECT c.name, SUM(t.amount) as total FROM transactions t
     JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
     AND DATE_FORMAT(t.transaction_date, '%Y-%m') = ?
     GROUP BY c.name ORDER BY total DESC LIMIT 3`,
    [userId, month]
  );

  if (level !== 'normal' && topCategories.length > 0) {
    suggestions.push(`重点关注：${topCategories.map((c) => c.name).join('、')}`);
  }

  return { level, message, predictedTotal, budgetRemaining, suggestions };
}

export async function generateConsumptionReport(userId: string, period: string) {
  const now = new Date();
  let startDate: string;
  let endDate = now.toISOString().slice(0, 10);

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
    case 'year': {
      startDate = `${now.getFullYear()}-01-01`;
      break;
    }
    default:
      startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  }

  const expenses = await query<{ total: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
     WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
     AND transaction_date BETWEEN ? AND ?`,
    [userId, startDate, endDate]
  );
  const income = await query<{ total: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
     WHERE user_id = ? AND type = 'income' AND deleted_at IS NULL
     AND transaction_date BETWEEN ? AND ?`,
    [userId, startDate, endDate]
  );

  const topCategories = await query<{ name: string; total: number; icon: string }[]>(
    `SELECT c.name, c.icon, SUM(t.amount) as total FROM transactions t
     JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
     AND t.transaction_date BETWEEN ? AND ?
     GROUP BY c.id, c.name, c.icon ORDER BY total DESC LIMIT 5`,
    [userId, startDate, endDate]
  );

  const totalExpense = Number(expenses[0]?.total || 0);
  const totalIncome = Number(income[0]?.total || 0);

  const unreasonable: { type: string; description: string; amount: number }[] = [];

  const frequentSmall = await query<{ note: string; cnt: number; total: number }[]>(
    `SELECT note, COUNT(*) as cnt, SUM(amount) as total FROM transactions
     WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
     AND transaction_date BETWEEN ? AND ? AND amount < 50
     GROUP BY note HAVING cnt >= 5 ORDER BY cnt DESC LIMIT 3`,
    [userId, startDate, endDate]
  );
  for (const item of frequentSmall) {
    unreasonable.push({
      type: '高频小额',
      description: `「${item.note}」本月消费 ${item.cnt} 次，共 ¥${item.total}`,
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
