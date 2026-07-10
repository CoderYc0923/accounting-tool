/**
 * ReadActionGate — 只读操作自动放行
 */
import type { GateDecision } from '../types.js';

export function evaluateReadGate(): GateDecision {
  return 'executed';
}
