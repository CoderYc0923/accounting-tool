/**
 * 预算写入服务
 */
import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db.js';
import prisma from '../config/db.js';

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export interface CategoryBudgetInput {
  categoryName: string;
  amount: number;
}

export interface SetMonthlyBudgetsInput {
  totalAmount?: number;
  categoryBudgets?: CategoryBudgetInput[];
  month?: string;
}

export interface SetMonthlyBudgetsResult {
  month: string;
  totalAmount?: number;
  appliedCategories: { categoryName: string; amount: number }[];
  failedCategories: { categoryName: string; error: string }[];
}

async function upsertMonthlyTotalBudgetRow(userId: string, amount: number, month: string) {
  const existing = await prisma.budgets.findFirst({
    where: { user_id: userId, month, category_id: null, family_id: null },
  });
  if (existing) {
    await prisma.budgets.update({ where: { id: existing.id }, data: { amount } });
  } else {
    await prisma.budgets.create({
      data: { id: uuidv4(), user_id: userId, amount, month },
    });
  }
}

/** 设置默认总预算（users.monthly_budget + 当月 budgets 快照） */
export async function setTotalBudget(userId: string, amount: number, month?: string) {
  const m = month || currentMonth();
  await query('UPDATE users SET monthly_budget = ? WHERE id = ?', [amount, userId]);
  await upsertMonthlyTotalBudgetRow(userId, amount, m);
}

export async function setCategoryBudget(
  userId: string,
  categoryId: string,
  amount: number,
  month?: string,
) {
  const m = month || currentMonth();
  const existing = await query<Array<{ id: string }>>(
    'SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND month = ?',
    [userId, categoryId, m],
  );
  if (existing.length > 0) {
    await query('UPDATE budgets SET amount = ? WHERE id = ?', [amount, existing[0].id]);
  } else {
    await query(
      'INSERT INTO budgets (id, user_id, category_id, amount, month) VALUES (?, ?, ?, ?, ?)',
      [uuidv4(), userId, categoryId, amount, m],
    );
  }
}

export async function resolveCategoryIdByName(userId: string, categoryName: string) {
  const category = await prisma.categories.findFirst({
    where: {
      name: categoryName,
      OR: [{ is_system: true }, { user_id: userId }],
    },
    select: { id: true, name: true },
  });
  return category;
}

/** 批量设置当月总预算 + 多类目预算 */
export async function setMonthlyBudgets(
  userId: string,
  input: SetMonthlyBudgetsInput,
): Promise<SetMonthlyBudgetsResult> {
  const month = input.month || currentMonth();
  const appliedCategories: SetMonthlyBudgetsResult['appliedCategories'] = [];
  const failedCategories: SetMonthlyBudgetsResult['failedCategories'] = [];

  if (input.totalAmount != null && input.totalAmount > 0) {
    await setTotalBudget(userId, input.totalAmount, month);
  }

  if (input.categoryBudgets?.length) {
    for (const cat of input.categoryBudgets) {
      const category = await resolveCategoryIdByName(userId, cat.categoryName);
      if (!category) {
        failedCategories.push({ categoryName: cat.categoryName, error: '类目不存在' });
        continue;
      }
      await setCategoryBudget(userId, category.id, cat.amount, month);
      appliedCategories.push({ categoryName: category.name, amount: cat.amount });
    }
  }

  return {
    month,
    totalAmount: input.totalAmount,
    appliedCategories,
    failedCategories,
  };
}

export async function applyBudgetSuggestions(
  userId: string,
  input: {
    totalAmount?: number;
    categories?: { categoryName: string; amount: number }[];
  },
) {
  await setMonthlyBudgets(userId, {
    totalAmount: input.totalAmount,
    categoryBudgets: input.categories?.map((c) => ({
      categoryName: c.categoryName,
      amount: c.amount,
    })),
  });
}
