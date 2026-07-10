/**
 * budgetAgent — LangChain Chain + StructuredOutput
 * 职责：基于历史消费生成结构化预算建议 JSON
 * Agent 链路：Orchestrator → budgetAgent → analyzeBudgetRisk + modelFactory
 */
import { StructuredOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { query } from '../../../config/db.js';
import { analyzeBudgetRisk } from '../../../services/aiService.js';
import { monthDateRange } from '../../../utils/dateRange.js';
import { createChatModelForUser } from '../models/modelFactory.js';
import { budgetPrompt } from '../prompts/budget.js';
import { logger } from '../../../utils/logger.js';

export interface BudgetSuggestionItem {
  categoryName: string;
  categoryId?: string;
  suggestedAmount: number;
  reason: string;
  adoptable: boolean;
}

export interface BudgetAgentResult {
  summary: string;
  suggestions: BudgetSuggestionItem[];
  risk: Awaited<ReturnType<typeof analyzeBudgetRisk>>;
  usedFallback: boolean;
}

/** 兼容 aiService / routes 导出名 */
export type BudgetSuggestion = BudgetAgentResult;

const suggestionSchema = z.object({
  summary: z.string(),
  suggestions: z.array(
    z.object({
      categoryName: z.string(),
      suggestedAmount: z.number(),
      reason: z.string(),
      adoptable: z.boolean().optional().default(true),
    })
  ),
});

const parser = StructuredOutputParser.fromZodSchema(suggestionSchema);

/** 规则引擎兜底建议 */
async function buildRuleBasedSuggestions(
  userId: string,
  risk: Awaited<ReturnType<typeof analyzeBudgetRisk>>
): Promise<BudgetAgentResult> {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const { start, end } = monthDateRange(month);

  const topCategories = await query<{ id: string; name: string; total: number }[]>(
    `SELECT c.id, c.name, SUM(t.amount) AS total
     FROM transactions t
     JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
     AND t.transaction_date >= ? AND t.transaction_date < ?
     GROUP BY c.id, c.name ORDER BY total DESC LIMIT 5`,
    [userId, start, end]
  );

  const suggestions: BudgetSuggestionItem[] = topCategories.map((c) => {
    const total = Number(c.total);
    const suggested = risk.level === 'danger' ? Math.round(total * 0.8) : Math.round(total * 0.9);
    return {
      categoryId: c.id,
      categoryName: c.name,
      suggestedAmount: suggested,
      reason: risk.level !== 'normal' ? '当前消费过快，建议削减 10-20%' : '维持当前水平',
      adoptable: true,
    };
  });

  return {
    summary: risk.message,
    suggestions,
    risk,
    usedFallback: true,
  };
}

/**
 * 生成预算建议
 */
export async function runBudgetAgent(userId: string): Promise<BudgetAgentResult> {
  const risk = await analyzeBudgetRisk(userId);
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const { start, end } = monthDateRange(month);

  const users = await query<{ monthly_budget: number }[]>(
    'SELECT monthly_budget FROM users WHERE id = ?',
    [userId]
  );
  const monthlyBudget = Number(users[0]?.monthly_budget ?? 0);

  const spent = await query<{ total: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
     WHERE user_id = ? AND type = 'expense' AND deleted_at IS NULL
     AND transaction_date >= ? AND transaction_date < ?`,
    [userId, start, end]
  );
  const totalSpent = Number(spent[0]?.total ?? 0);

  const topCategories = await query<{ name: string; total: number }[]>(
    `SELECT c.name, SUM(t.amount) AS total
     FROM transactions t JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
     AND t.transaction_date >= ? AND t.transaction_date < ?
     GROUP BY c.name ORDER BY total DESC LIMIT 5`,
    [userId, start, end]
  );
  const topCategoriesStr = topCategories
    .map((c) => `${c.name}: ¥${Number(c.total)}`)
    .join('、');

  const { model } = await createChatModelForUser(userId);
  if (!model) {
    return buildRuleBasedSuggestions(userId, risk);
  }

  try {
    const chain = RunnableSequence.from([budgetPrompt, model, parser]);
    const result = await chain.invoke({
      monthlyBudget,
      totalSpent,
      predictedTotal: risk.predictedTotal,
      riskLevel: risk.level,
      topCategories: topCategoriesStr || '无',
      format_instructions: parser.getFormatInstructions(),
    });

    const suggestions: BudgetSuggestionItem[] = result.suggestions.map((s) => ({
      categoryName: s.categoryName,
      suggestedAmount: s.suggestedAmount,
      reason: s.reason,
      adoptable: s.adoptable ?? true,
    }));

    return {
      summary: result.summary,
      suggestions,
      risk,
      usedFallback: false,
    };
  } catch (err) {
    logger.warn({ err, userId }, 'budgetAgent LLM 失败，使用规则兜底');
    return buildRuleBasedSuggestions(userId, risk);
  }
}
