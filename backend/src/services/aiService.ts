/**
 * AI 记账与消费分析服务（薄门面）。
 * 委托 orchestrator 实现，兼容现有 routes 调用方。
 */
import prisma, { query } from '../config/db.js';
import {
  orchestrateParse,
  orchestrateBudgetSuggestion,
} from '../ai/orchestrator.js';
import { narrateReport } from '../ai/langchain/agents/reportAgent.js';
import { buildConsumptionReportData } from './consumptionReportData.js';
import type { ParsedTransaction } from '../ai/langchain/agents/parseAgent.js';
import type { BudgetSuggestion } from '../ai/langchain/agents/budgetAgent.js';

export type { ParsedTransaction };

export async function parseTransactionText(
  userId: string,
  text: string,
): Promise<ParsedTransaction> {
  return orchestrateParse(userId, text);
}

export async function addLearningRule(
  userId: string,
  keyword: string,
  categoryId: string,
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

  const cat = await prisma.categories.findUnique({
    where: { id: categoryId },
    select: { name: true, parent_id: true },
  });
  if (cat) {
    let parentName: string | undefined;
    if (cat.parent_id) {
      const parent = await prisma.categories.findUnique({
        where: { id: cat.parent_id },
        select: { name: true },
      });
      parentName = parent?.name;
    }
    const { syncLearningRuleToSemantic } = await import('../ai/semantic/semanticLearning.js');
    syncLearningRuleToSemantic(userId, keyword, categoryId, cat.name, parentName).catch(() => {});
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
    [userId],
  );
  const budget = Number(users[0]?.monthly_budget || 0);

  const spent = await query<{ total: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
     WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
     AND DATE_FORMAT(transaction_date, '%Y-%m') = ?`,
    [userId, month],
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
    [userId, month],
  );

  if (level !== 'normal' && topCategories.length > 0) {
    suggestions.push(`重点关注：${topCategories.map((c) => c.name).join('、')}`);
  }

  return { level, message, predictedTotal, budgetRemaining, suggestions };
}

export async function generateConsumptionReport(userId: string, period: string) {
  const reportData = await buildConsumptionReportData(userId, period);
  const { narrative } = await narrateReport(userId, reportData, { saveSummary: true });
  return { ...reportData, narrative };
}

export async function getBudgetSuggestions(userId: string): Promise<BudgetSuggestion> {
  return orchestrateBudgetSuggestion(userId);
}
