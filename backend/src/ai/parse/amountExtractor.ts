/**
 * AmountExtractor — 从口语提取金额与备注
 */
import type { AmountExtraction } from './types.js';

const AMOUNT_PATTERNS = [
  /(\d+(?:\.\d{1,2})?)\s*元/,
  /¥\s*(\d+(?:\.\d{1,2})?)/,
  /(\d+(?:\.\d{1,2})?)\s*(?:块|块钱)/,
  /^(\d+(?:\.\d{1,2})?)$/,
];

export function extractAmountFromText(text: string): AmountExtraction {
  for (const p of AMOUNT_PATTERNS) {
    const m = text.match(p);
    if (m) {
      return { amount: parseFloat(m[1]), note: text.replace(m[0], '').trim() };
    }
  }
  const numMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
  if (numMatch) {
    return { amount: parseFloat(numMatch[1]), note: text.replace(numMatch[0], '').trim() };
  }
  return { amount: 0, note: text };
}
