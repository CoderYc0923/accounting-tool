/**
 * Intent 阶段 — 消费 ResolvedContext 的路由包装
 */
import { routeIntent } from '../../kernel/router/intentRouter.js';
import type { ConversationState, RoutedIntent } from '../../kernel/types.js';
import type { ResolvedContext } from '../types.js';
import { detectSpendingDetailIntent } from './detectors/spendingDetailDetector.js';

export async function routeIntentWithContext(
  message: string,
  state: ConversationState,
  resolved: ResolvedContext
): Promise<RoutedIntent> {
  const detail = detectSpendingDetailIntent(message, resolved);
  if (detail) return detail;

  return routeIntent(message, state, resolved);
}
