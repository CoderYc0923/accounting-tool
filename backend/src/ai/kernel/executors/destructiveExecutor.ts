/**
 * destructiveExecutor — 删改类写操作（始终 preview）
 */
import {
  deleteCategory,
  findUserCategoryByName,
} from '../../../services/categoryService.js';
import {
  deleteTransaction,
  findTransactionById,
  searchTransactions,
  updateTransaction,
} from '../../../services/transactionService.js';
import type { DestructiveKind } from '../router/detectors/destructiveDetector.js';
import {
  extractCategoryNameForDelete,
  extractSearchHint,
  extractUpdateAmount,
} from '../router/detectors/destructiveDetector.js';
import type { ExecutionResult } from '../types.js';

export async function executeDestructive(
  userId: string,
  kind: DestructiveKind,
  message: string
): Promise<ExecutionResult> {
  switch (kind) {
    case 'delete_transaction':
      return executeDeleteTransaction(userId, message);
    case 'update_transaction':
      return executeUpdateTransaction(userId, message);
    case 'delete_category':
      return executeDeleteCategory(userId, message);
  }
}

async function executeDeleteTransaction(userId: string, message: string): Promise<ExecutionResult> {
  const searchHint = extractSearchHint(message);
  const matches = searchHint ? await searchTransactions(userId, searchHint, 3) : [];

  if (matches.length === 0) {
    return {
      success: false,
      action: 'transaction_deleted',
      gateDecision: 'slot_fill',
      missing: ['searchHint'],
      error: '未找到匹配的账单',
    };
  }
  if (matches.length > 1) {
    return {
      success: false,
      action: 'transaction_deleted',
      gateDecision: 'preview',
      preview: { candidates: matches },
      error: 'multiple_matches',
    };
  }

  const existing = matches[0];
  return {
    success: false,
    action: 'transaction_deleted',
    gateDecision: 'preview',
    preview: {
      id: existing.id,
      amount: existing.amount,
      categoryName: existing.category_name,
      note: existing.note,
      transactionDate: existing.transaction_date,
    },
    error: 'awaiting_confirmation',
  };
}

async function executeUpdateTransaction(userId: string, message: string): Promise<ExecutionResult> {
  const searchHint = extractSearchHint(message);
  const newAmount = extractUpdateAmount(message);
  const matches = searchHint ? await searchTransactions(userId, searchHint, 3) : [];

  if (matches.length === 0) {
    return {
      success: false,
      action: 'transaction_updated',
      gateDecision: 'slot_fill',
      missing: ['searchHint'],
      error: '未找到匹配的账单',
    };
  }
  if (matches.length > 1) {
    return {
      success: false,
      action: 'transaction_updated',
      gateDecision: 'preview',
      preview: { candidates: matches },
      error: 'multiple_matches',
    };
  }

  const existing = matches[0];
  return {
    success: false,
    action: 'transaction_updated',
    gateDecision: 'preview',
    preview: {
      id: existing.id,
      amount: existing.amount,
      categoryName: existing.category_name,
      note: existing.note,
      transactionDate: existing.transaction_date,
      newAmount,
    },
    error: 'awaiting_confirmation',
  };
}

async function executeDeleteCategory(userId: string, message: string): Promise<ExecutionResult> {
  const categoryName = extractCategoryNameForDelete(message);
  if (!categoryName) {
    return {
      success: false,
      action: 'category_deleted',
      gateDecision: 'slot_fill',
      missing: ['categoryName'],
      error: '请说明要删除的类目名称',
    };
  }

  const cat = await findUserCategoryByName(userId, categoryName);
  if (!cat) {
    return {
      success: false,
      action: 'category_deleted',
      gateDecision: 'rejected',
      error: `未找到类目「${categoryName}」`,
    };
  }
  if (cat.is_system) {
    return {
      success: false,
      action: 'category_deleted',
      gateDecision: 'rejected',
      error: '系统类目不可删除',
    };
  }

  return {
    success: false,
    action: 'category_deleted',
    gateDecision: 'preview',
    preview: { id: cat.id, name: cat.name },
    error: 'awaiting_confirmation',
  };
}

export async function executeDestructiveFromPreview(
  userId: string,
  action: 'transaction_deleted' | 'transaction_updated' | 'category_deleted',
  preview: Record<string, unknown>
): Promise<ExecutionResult> {
  if (action === 'transaction_deleted') {
    const id = String(preview.id ?? '');
    const existing = await findTransactionById(userId, id);
    if (!existing) {
      return { success: false, action, gateDecision: 'rejected', error: '账单不存在' };
    }
    await deleteTransaction(userId, id);
    return { success: true, action, gateDecision: 'executed', data: { id } };
  }

  if (action === 'transaction_updated') {
    const id = String(preview.id ?? '');
    const existing = await findTransactionById(userId, id);
    if (!existing) {
      return { success: false, action, gateDecision: 'rejected', error: '账单不存在' };
    }
    const amount = preview.newAmount !== undefined ? Number(preview.newAmount) : undefined;
    await updateTransaction(userId, id, { amount, note: preview.newNote as string | undefined });
    return {
      success: true,
      action,
      gateDecision: 'executed',
      data: { id, amount, note: preview.newNote },
    };
  }

  if (action === 'category_deleted') {
    const id = String(preview.id ?? '');
    await deleteCategory(userId, id);
    return {
      success: true,
      action,
      gateDecision: 'executed',
      data: { name: String(preview.name ?? '') },
    };
  }

  return { success: false, action, gateDecision: 'rejected', error: 'unsupported_action' };
}
