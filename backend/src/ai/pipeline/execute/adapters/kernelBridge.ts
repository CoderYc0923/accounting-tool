/**
 * kernelBridge — 委托现有 Kernel Executor
 */
import { executeBudget } from '../../../kernel/executors/budgetExecutor.js';
import { executeCategoryCreate } from '../../../kernel/executors/categoryExecutor.js';
import { executeConfirmPending, executeRejectPending } from '../../../kernel/executors/confirmExecutor.js';
import { executeDestructive } from '../../../kernel/executors/destructiveExecutor.js';
import { executeRecord } from '../../../kernel/executors/recordExecutor.js';
import { executeSpendingQuery } from '../../../kernel/executors/queryExecutor.js';
import { createPending } from '../../../kernel/session/conversationState.js';
import type {
  ConversationState,
  ExecutionResult,
  RoutedIntent,
} from '../../../kernel/types.js';
import { executeSpendingDetail } from '../spendingDetailExecutor.js';

export async function executeRoutedIntent(
  userId: string,
  intent: RoutedIntent,
  state: ConversationState,
  options?: { deferPending?: boolean }
): Promise<{ results: ExecutionResult[]; state: ConversationState }> {
  const deferPending = options?.deferPending ?? false;
  const results: ExecutionResult[] = [];

  switch (intent.kind) {
    case 'confirm_pending': {
      const { result, nextState } = await executeConfirmPending(userId, state);
      return { results: [result], state: nextState };
    }
    case 'reject_pending': {
      const { result, nextState } = executeRejectPending(state);
      return { results: [result], state: nextState };
    }
    case 'record': {
      const result = await executeRecord(userId, intent.sourceText, intent.confidence);
      results.push(result);
      if (
        !deferPending &&
        result.gateDecision === 'preview' &&
        result.preview &&
        result.action
      ) {
        return {
          results,
          state: { ...state, pending: createPending(result.action, result.preview) },
        };
      }
      break;
    }
    case 'spending_query': {
      if (intent.spendingQuery) {
        results.push(await executeSpendingQuery(userId, intent.spendingQuery));
      }
      break;
    }
    case 'spending_detail': {
      if (intent.spendingDetail) {
        results.push(await executeSpendingDetail(userId, intent.spendingDetail));
      }
      break;
    }
    case 'destructive_write': {
      if (intent.destructiveKind) {
        const result = await executeDestructive(userId, intent.destructiveKind, intent.sourceText);
        results.push(result);
        if (
          !deferPending &&
          result.gateDecision === 'preview' &&
          result.preview &&
          result.action
        ) {
          return {
            results,
            state: { ...state, pending: createPending(result.action, result.preview) },
          };
        }
      }
      break;
    }
    case 'budget_write': {
      const result = await executeBudget(userId, intent.sourceText);
      results.push(result);
      if (
        !deferPending &&
        result.gateDecision === 'preview' &&
        result.preview &&
        result.action
      ) {
        return {
          results,
          state: { ...state, pending: createPending(result.action, result.preview) },
        };
      }
      break;
    }
    case 'category_write': {
      const result = await executeCategoryCreate(userId, intent.sourceText);
      results.push(result);
      if (
        !deferPending &&
        result.gateDecision === 'preview' &&
        result.preview &&
        result.action
      ) {
        return {
          results,
          state: { ...state, pending: createPending(result.action, result.preview) },
        };
      }
      break;
    }
    default:
      break;
  }

  return { results, state };
}
