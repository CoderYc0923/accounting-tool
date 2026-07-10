import { createQueryTransactionsTool } from './queryTransactions.js';
import { createGetBudgetStatusTool } from './getBudgetStatus.js';
import { createGetCategoryBreakdownTool } from './getCategoryBreakdown.js';
import { createGetMonthlySpendingSummaryTool } from './getMonthlySpendingSummary.js';
import { createListCategoriesTool } from './listCategories.js';
import { createCreateTransactionTool } from './createTransaction.js';
import { createSetTotalBudgetTool } from './setTotalBudget.js';
import { createSetCategoryBudgetTool } from './setCategoryBudget.js';
import { createSetMonthlyBudgetsTool } from './setMonthlyBudgets.js';
import { createApplyBudgetSuggestionsTool } from './applyBudgetSuggestions.js';
import { createCreateBackupTool } from './createBackup.js';
import { createCreateCategoryTool } from './createCategory.js';
import { createUpdateCategoryTool } from './updateCategory.js';
import { createCreateFamilyTool } from './createFamily.js';
import { createJoinFamilyTool } from './joinFamily.js';
import {
  createDeleteTransactionTool,
  createUpdateTransactionTool,
} from './transactionMutations.js';
import {
  createDeleteCategoryTool,
  createRemoveFamilyMemberTool,
} from './destructiveActions.js';

/** 创建当前用户专属的只读 SQL Tools */
export function createSqlTools(userId: string) {
  return [
    createGetMonthlySpendingSummaryTool(userId),
    createGetBudgetStatusTool(userId),
    createGetCategoryBreakdownTool(userId),
    createQueryTransactionsTool(userId),
    createListCategoriesTool(userId),
  ];
}

/** 创建当前用户专属的写 Tools（对话式操作） */
export function createWriteTools(userId: string) {
  return [
    createCreateTransactionTool(userId),
    createSetMonthlyBudgetsTool(userId),
    createSetTotalBudgetTool(userId),
    createSetCategoryBudgetTool(userId),
    createApplyBudgetSuggestionsTool(userId),
    createCreateBackupTool(userId),
    createCreateCategoryTool(userId),
    createUpdateCategoryTool(userId),
    createCreateFamilyTool(userId),
    createJoinFamilyTool(userId),
    createUpdateTransactionTool(userId),
    createDeleteTransactionTool(userId),
    createDeleteCategoryTool(userId),
    createRemoveFamilyMemberTool(userId),
  ];
}

/** 全部 Chat Tools（读 + 写） */
export function createChatTools(userId: string) {
  return [...createSqlTools(userId), ...createWriteTools(userId)];
}

export { createCreateTransactionTool } from './createTransaction.js';
