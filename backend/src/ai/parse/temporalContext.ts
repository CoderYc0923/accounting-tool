/**
 * TemporalResolver — 从口语解析记账日期与时段参考时刻
 * 与 spendingPeriod 查账区间分离：此处面向单笔记账的 transaction_date
 */
import { formatLocalDate } from '../../utils/spendingPeriod.js';
import type { DayPart, TemporalContext } from './types.js';

const RELATIVE_DAY_PATTERNS: Array<{ re: RegExp; offsetDays: number }> = [
  { re: /大前天/, offsetDays: -3 },
  { re: /前天/, offsetDays: -2 },
  { re: /昨天|昨晚|昨夜|昨天晚上|昨日晚上|昨日/, offsetDays: -1 },
  { re: /今天|今日|今早|今晚|今天晚上|刚才|刚刚/, offsetDays: 0 },
];

/** 时段 → 参考时刻（本地小时） */
const DAY_PART_HOUR: Record<DayPart, number> = {
  morning: 7,
  noon: 12,
  afternoon: 15,
  evening: 19,
  night: 23,
};

/** 从文本提取时段（优先级：更具体的在前） */
export function extractDayPartFromText(text: string): DayPart | undefined {
  if (/夜宵|半夜|深夜|凌晨/.test(text)) return 'night';
  if (/早上|早晨|清晨|早点|早饭|早餐/.test(text)) return 'morning';
  if (/中午|午饭|中饭|午餐/.test(text)) return 'noon';
  if (/下午/.test(text)) return 'afternoon';
  if (/晚上|晚饭|晚餐|夜里|夜间|昨晚|夜间|夜里/.test(text)) return 'evening';
  return undefined;
}

function resolveRelativeDayOffset(text: string): { offsetDays: number; source: TemporalContext['dateSource'] } {
  for (const { re, offsetDays } of RELATIVE_DAY_PATTERNS) {
    if (re.test(text)) {
      return { offsetDays, source: 'relative' };
    }
  }

  const iso = text.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (iso) {
    return { offsetDays: 0, source: 'explicit' };
  }

  return { offsetDays: 0, source: 'default_today' };
}

function resolveExplicitDate(text: string, now: Date): string | null {
  const iso = text.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (!iso) return null;
  const y = iso[1];
  const m = iso[2].padStart(2, '0');
  const d = iso[3].padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysLocal(base: Date, days: number): Date {
  const r = new Date(base);
  r.setDate(r.getDate() + days);
  return r;
}

function buildReferenceTime(dateStr: string, dayPart: DayPart | undefined, now: Date): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const ref = new Date(y, m - 1, d);

  if (dayPart) {
    ref.setHours(DAY_PART_HOUR[dayPart], 0, 0, 0);
    return ref;
  }

  const todayStr = formatLocalDate(now);
  if (dateStr === todayStr) {
    ref.setHours(now.getHours(), now.getMinutes(), 0, 0);
  } else {
    ref.setHours(12, 0, 0, 0);
  }
  return ref;
}

/**
 * 解析记账时间与时段上下文
 * @param text 用户原文
 * @param now 服务端当前时刻（可注入便于测试）
 */
export function resolveTemporalContext(text: string, now: Date = new Date()): TemporalContext {
  const explicit = resolveExplicitDate(text, now);
  const { offsetDays, source } = resolveRelativeDayOffset(text);

  const transactionDate =
    explicit ??
    formatLocalDate(addDaysLocal(now, offsetDays));

  const dayPart = extractDayPartFromText(text);
  const referenceTime = buildReferenceTime(transactionDate, dayPart, now);

  return {
    transactionDate,
    referenceTime,
    dayPart,
    dateSource: explicit ? 'explicit' : source,
  };
}
