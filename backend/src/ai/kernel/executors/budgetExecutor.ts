/**
 * budgetExecutor — 预算设置（preview 后确认落库）
 */
import { setCategoryBudget, setMonthlyBudgets, resolveCategoryIdByName } from '../../../services/budgetService.js';
import {
  extractBudgetAmounts,
  extractBudgetMonth,
} from '../router/detectors/budgetDetector.js';
import type { ExecutionResult } from '../types.js';

export async function executeBudget(userId: string, message: string): Promise<ExecutionResult> {
  const { totalAmount, categoryBudgets } = extractBudgetAmounts(message);
  const month = extractBudgetMonth(message);

  if (!totalAmount && categoryBudgets.length === 0) {
    return {
      success: false,
      action: 'budget_applied',
      gateDecision: 'slot_fill',
      missing: ['totalAmount', 'categoryBudgets'],
      error: '请提供总预算或类目预算',
    };
  }

  if (categoryBudgets.length === 0 && totalAmount) {
    return {
      success: false,
      action: 'budget_set',
      gateDecision: 'preview',
      preview: { kind: 'total', totalAmount, month },
      error: 'awaiting_confirmation',
    };
  }

  if (categoryBudgets.length === 1 && !totalAmount) {
    const { categoryName, amount } = categoryBudgets[0];
    return {
      success: false,
      action: 'budget_set',
      gateDecision: 'preview',
      preview: { kind: 'category', categoryName, amount, month },
      error: 'awaiting_confirmation',
    };
  }

  return {
    success: false,
    action: 'budget_applied',
    gateDecision: 'preview',
    preview: { totalAmount, categoryBudgets, month },
    error: 'awaiting_confirmation',
  };
}

export async function executeBudgetFromPreview(
  userId: string,
  action: 'budget_set' | 'budget_applied',
  preview: Record<string, unknown>
): Promise<ExecutionResult> {
  if (action === 'budget_set' && preview.kind === 'category') {
    const category = await resolveCategoryIdByName(userId, String(preview.categoryName ?? ''));
    if (!category) {
      return {
        success: false,
        action,
        gateDecision: 'rejected',
        error: `未找到类目「${preview.categoryName}」`,
      };
    }
    await setCategoryBudget(userId, category.id, Number(preview.amount ?? 0));
    return {
      success: true,
      action,
      gateDecision: 'executed',
      data: {
        kind: 'category',
        categoryName: category.name,
        amount: preview.amount,
      },
    };
  }

  if (action === 'budget_set' && preview.kind === 'total') {
    const result = await setMonthlyBudgets(userId, {
      totalAmount: Number(preview.totalAmount ?? 0),
      month: preview.month as string | undefined,
    });
    return {
      success: true,
      action: 'budget_applied',
      gateDecision: 'executed',
      data: result as unknown as Record<string, unknown>,
    };
  }

  const result = await setMonthlyBudgets(userId, {
    totalAmount: preview.totalAmount as number | undefined,
    categoryBudgets: preview.categoryBudgets as Array<{ categoryName: string; amount: number }>,
    month: preview.month as string | undefined,
  });

  if (
    !preview.totalAmount &&
    result.appliedCategories.length === 0 &&
    result.failedCategories.length > 0
  ) {
    return {
      success: false,
      action: 'budget_applied',
      gateDecision: 'rejected',
      error: '所有类目均未能匹配',
      data: result as unknown as Record<string, unknown>,
    };
  }

  return {
    success: true,
    action: 'budget_applied',
    gateDecision: 'executed',
    data: result as unknown as Record<string, unknown>,
  };
}
