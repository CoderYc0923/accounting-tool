/**
 * IntentPlanner — 低置信 multi-intent LLM 拆句（仅规划，执行仍过 Gate）
 */
import { z } from 'zod';
import { env } from '../../../config/env.js';
import { createChatModelForUser } from '../../langchain/models/modelFactory.js';
import { routeIntent, routeIntentRules } from '../router/intentRouter.js';
import type { RoutedIntent } from '../types.js';

const planSchema = z.object({
  segments: z.array(
    z.object({
      text: z.string(),
      kind: z.enum([
        'record',
        'spending_query',
        'destructive_write',
        'budget_write',
        'category_write',
        'general',
      ]),
    })
  ),
});

/** 消息是否可能含多个意图 */
export function mightBeMultiIntent(message: string): boolean {
  const parts = message.split(/[，,；;。！？\n]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return false;

  let intentCount = 0;
  for (const part of parts) {
    const routed = routeIntentRules(part, {});
    if (routed.kind !== 'general') intentCount++;
  }
  return intentCount >= 2;
}

/**
 * 尝试用 LLM 拆句；失败或禁用时返回 null，由 general 路径处理。
 */
export async function planIntents(userId: string, message: string): Promise<RoutedIntent[] | null> {
  if (!env.aiPlannerEnabled || !mightBeMultiIntent(message)) {
    return null;
  }

  const { model } = await createChatModelForUser(userId, { forcePlatform: true });
  if (!model) return null;

  const prompt = `将用户消息拆成独立意图片段。每段只能有一种意图：record(记账)、spending_query(查账)、destructive_write(删改)、budget_write(预算)、category_write(类目)、general(其他)。
只输出 JSON：{"segments":[{"text":"...","kind":"..."}]}
用户消息：${message}`;

  try {
    const response = await model.invoke(prompt);
    const content = typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = planSchema.safeParse(JSON.parse(jsonMatch[0]));
    if (!parsed.success || parsed.data.segments.length < 2) return null;

    const routed: RoutedIntent[] = [];
    for (const seg of parsed.data.segments) {
      const base = await routeIntent(seg.text, {});
      if (base.kind !== 'general') {
        routed.push({ ...base, sourceText: seg.text });
      } else {
        routed.push({ kind: seg.kind, confidence: 'low' as const, sourceText: seg.text });
      }
    }
    return routed;
  } catch {
    return null;
  }
}

/** 规则快速检测是否含 record + query 混合（无需 LLM） */
export function detectRuleBasedMultiIntent(message: string): RoutedIntent[] | null {
  const parts = message.split(/[，,；;。！？\n]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return null;

  const intents: RoutedIntent[] = [];
  for (const part of parts) {
    const routed = routeIntentRules(part, {});
    if (routed.kind !== 'general') {
      intents.push({ ...routed, sourceText: part });
    }
  }
  return intents.length >= 2 ? intents : null;
}

/**
 * L2 fallback：保留可识别段，general 段标记为 unrecognized 占位
 */
export function routeSegmentsToIntents(segmentIntents: RoutedIntent[]): RoutedIntent[] {
  if (segmentIntents.length < 2) return segmentIntents;

  const actionable = segmentIntents.filter((i) => i.kind !== 'general');
  if (actionable.length >= 2) return segmentIntents;

  const result: RoutedIntent[] = [];
  for (const intent of segmentIntents) {
    if (intent.kind !== 'general') {
      result.push(intent);
    } else {
      result.push({
        kind: 'general',
        confidence: 'low',
        sourceText: intent.sourceText,
      });
    }
  }
  return result.length >= 2 ? result : segmentIntents;
}
