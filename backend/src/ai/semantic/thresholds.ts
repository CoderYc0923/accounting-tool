/**
 * 语义匹配阈值 — 从环境变量读取
 */
import { env } from '../../config/env.js';

export function getSemanticThreshold(): number {
  return env.aiSemanticThreshold;
}

export function getSemanticAmbiguityMargin(): number {
  return env.aiSemanticAmbiguityMargin;
}

/** 判断 top 分数是否达到命中阈值，且与次高分有足够分差 */
export function isConfidentSemanticScore(
  topScore: number,
  secondScore: number | undefined
): boolean {
  if (topScore < getSemanticThreshold()) return false;
  if (secondScore === undefined) return true;
  return topScore - secondScore >= getSemanticAmbiguityMargin();
}
