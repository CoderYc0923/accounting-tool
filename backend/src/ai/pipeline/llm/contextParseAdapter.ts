/**
 * contextParseAdapter — 可选轻量 LLM 槽位解析（默认关闭）
 */
import { createChatModelForUser } from '../../langchain/models/modelFactory.js';
import type { RelativePeriod } from '../../../utils/spendingPeriod.js';
import type { ResolvedContext } from '../types.js';

const VALID_PERIODS = new Set<string>([
  'today',
  'yesterday',
  'this_week',
  'last_week',
  'this_month',
  'last_month',
  'this_year',
  'last_year',
  'last_7_days',
  'last_30_days',
]);

export async function tryContextParseLlm(
  userId: string,
  message: string,
  resolved: ResolvedContext
): Promise<ResolvedContext | null> {
  const { model } = await createChatModelForUser(userId, { forcePlatform: true });
  if (!model) return null;

  const prompt = `从用户追问中抽取查账上下文，只输出 JSON：
{"category":"类目名或null","relativePeriod":"this_month|last_month|today|yesterday|null","isDetailQuery":true|false}
用户：${message}
上轮主题：${JSON.stringify(resolved.lastTopic ?? null)}`;

  try {
    const response = await model.invoke(prompt);
    const text = typeof response.content === 'string' ? response.content.trim() : '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as {
      category?: string | null;
      relativePeriod?: string | null;
      isDetailQuery?: boolean;
    };

    if (!parsed.isDetailQuery) return null;

    const relativePeriod =
      parsed.relativePeriod && VALID_PERIODS.has(parsed.relativePeriod)
        ? (parsed.relativePeriod as RelativePeriod)
        : resolved.inheritedPeriod?.relativePeriod ?? resolved.lastTopic?.relativePeriod;

    return {
      ...resolved,
      isAmbiguous: false,
      inheritedCategory: parsed.category ?? resolved.inheritedCategory,
      inheritedPeriod: {
        relativePeriod,
        month: resolved.inheritedPeriod?.month ?? resolved.lastTopic?.month,
        year: resolved.inheritedPeriod?.year ?? resolved.lastTopic?.year,
      },
      lastTopic: resolved.lastTopic ?? {
        intent: 'spending_query',
        relativePeriod: relativePeriod ?? 'this_month',
        category: parsed.category ?? undefined,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch {
    return null;
  }
}
