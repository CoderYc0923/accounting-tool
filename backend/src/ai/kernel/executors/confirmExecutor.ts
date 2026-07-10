/**
 * ConfirmExecutor / RejectExecutor — pending 确认与取消
 */
import { executeBudgetFromPreview } from './budgetExecutor.js';
import { executeCategoryFromPreview } from './categoryExecutor.js';
import { executeDestructiveFromPreview } from './destructiveExecutor.js';
import { executeRecordFromPreview } from './recordExecutor.js';
import { isPendingExpired } from '../session/conversationState.js';
import type { ActionType } from '../../types/actionResults.js';
import type { ConversationState, ExecutionResult } from '../types.js';

const DESTRUCTIVE_ACTIONS = new Set<ActionType>([
  'transaction_deleted',
  'transaction_updated',
  'category_deleted',
]);

export async function executeConfirmPending(
  userId: string,
  state: ConversationState
): Promise<{ result: ExecutionResult; nextState: ConversationState }> {
  const pending = state.pending;
  if (!pending) {
    return {
      result: {
        success: false,
        gateDecision: 'rejected',
        error: 'no_pending',
      },
      nextState: state,
    };
  }

  if (isPendingExpired(pending)) {
    return {
      result: {
        success: false,
        action: pending.action,
        gateDecision: 'rejected',
        error: 'preview_expired',
        meta: { previewExpired: true },
      },
      nextState: { ...state, pending: undefined },
    };
  }

  const result = await executePendingAction(userId, pending.action, pending.preview);
  return { result, nextState: { ...state, pending: undefined } };
}

async function executePendingAction(
  userId: string,
  action: ActionType,
  preview: Record<string, unknown>
): Promise<ExecutionResult> {
  if (action === 'transaction_created') {
    return executeRecordFromPreview(userId, preview);
  }

  if (DESTRUCTIVE_ACTIONS.has(action)) {
    return executeDestructiveFromPreview(
      userId,
      action as 'transaction_deleted' | 'transaction_updated' | 'category_deleted',
      preview
    );
  }

  if (action === 'budget_set' || action === 'budget_applied') {
    return executeBudgetFromPreview(userId, action, preview);
  }

  if (action === 'category_created') {
    return executeCategoryFromPreview(userId, preview);
  }

  return {
    success: false,
    action,
    gateDecision: 'rejected',
    error: 'unsupported_pending',
  };
}

export function executeRejectPending(state: ConversationState): {
  result: ExecutionResult;
  nextState: ConversationState;
} {
  return {
    result: {
      success: true,
      gateDecision: 'executed',
      meta: {},
    },
    nextState: { ...state, pending: undefined },
  };
}
