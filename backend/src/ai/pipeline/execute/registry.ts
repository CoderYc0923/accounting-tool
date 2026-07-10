/**
 * Execute 注册表 — 可插拔 intent 处理（扩展点）
 */
import type { IntentKind } from '../../kernel/types.js';

export type ExecutorKind = IntentKind;

const registeredKinds = new Set<ExecutorKind>([
  'record',
  'spending_query',
  'spending_detail',
  'destructive_write',
  'budget_write',
  'category_write',
  'confirm_pending',
  'reject_pending',
]);

export function isRegisteredIntent(kind: IntentKind): boolean {
  return registeredKinds.has(kind);
}

export function registerIntentKind(kind: IntentKind): void {
  registeredKinds.add(kind);
}
