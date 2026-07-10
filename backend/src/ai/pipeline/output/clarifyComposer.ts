/**
 * clarifyComposer — 歧义/过期澄清输出
 */
import type { ExecutionResult } from '../../kernel/types.js';
import { pickClarifyReply } from '../prompts/clarifyTemplates.js';
import type { ResolvedContext } from '../types.js';

export function buildClarifyResult(
  message: string,
  resolved: ResolvedContext
): ExecutionResult {
  return {
    success: true,
    gateDecision: 'executed',
    meta: { clarifyReply: pickClarifyReply(message, resolved) },
  };
}

export function composeClarifyReply(result: ExecutionResult): string {
  return result.meta?.clarifyReply ?? '请问您想查账单明细，还是记一笔账？';
}
