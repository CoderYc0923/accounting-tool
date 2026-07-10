/**
 * 查账时间范围解析 — 服务端计算，避免 LLM 自行推算日期
 * 用于 get_monthly_spending_summary、get_category_breakdown 等聚合 Tool
 */
import { monthDateRange } from './dateRange.js';

/** 用户口语 → 服务端枚举（周一为一周起始，含当天） */
export type RelativePeriod =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'week_before_last'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'last_year';

export interface ResolvedPeriod {
  /** 含当天，YYYY-MM-DD */
  start: string;
  /** SQL 上界 transaction_date < endExclusive */
  endExclusive: string;
  /** 展示用标签 */
  label: string;
}

export function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** inclusive endDate → 次日 00:00 */
export function endDateExclusive(endDate: string): string {
  const d = new Date(`${endDate}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return formatLocalDate(d);
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** 所在自然周周一（本地时区） */
function startOfWeekMonday(d: Date): Date {
  const r = new Date(d);
  const dow = r.getDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  r.setDate(r.getDate() + offset);
  return r;
}

function currentMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export interface ResolveSpendingPeriodInput {
  now?: Date;
  month?: string;
  year?: string;
  relativePeriod?: RelativePeriod;
  startDate?: string;
  endDate?: string;
}

/**
 * 按优先级解析查账区间：relativePeriod > start/end > year > month > 默认本月至今
 */
export function resolveSpendingPeriod(input: ResolveSpendingPeriodInput): ResolvedPeriod {
  const now = input.now ?? new Date();
  const today = formatLocalDate(now);

  if (input.relativePeriod) {
    return resolveRelativePeriod(input.relativePeriod, now, today);
  }

  if (input.startDate && input.endDate) {
    return {
      start: input.startDate,
      endExclusive: endDateExclusive(input.endDate),
      label: `${input.startDate}~${input.endDate}`,
    };
  }

  if (input.year) {
    const y = Number(input.year);
    return {
      start: `${y}-01-01`,
      endExclusive: `${y + 1}-01-01`,
      label: `${y}年`,
    };
  }

  if (input.month) {
    const { start, end } = monthDateRange(input.month);
    const isCurrentMonth = input.month === currentMonthKey(now);
    return {
      start,
      endExclusive: isCurrentMonth ? endDateExclusive(today) : end,
      label: isCurrentMonth ? `${input.month}(至今)` : input.month,
    };
  }

  const thisMonth = currentMonthKey(now);
  const { start } = monthDateRange(thisMonth);
  return {
    start,
    endExclusive: endDateExclusive(today),
    label: `${thisMonth}(至今)`,
  };
}

function resolveRelativePeriod(
  period: RelativePeriod,
  now: Date,
  today: string
): ResolvedPeriod {
  switch (period) {
    case 'today':
      return { start: today, endExclusive: endDateExclusive(today), label: '今天' };

    case 'yesterday': {
      const y = formatLocalDate(addDays(now, -1));
      return { start: y, endExclusive: endDateExclusive(y), label: '昨天' };
    }

    case 'this_week': {
      const mon = formatLocalDate(startOfWeekMonday(now));
      return {
        start: mon,
        endExclusive: endDateExclusive(today),
        label: `本周(${mon}~${today})`,
      };
    }

    case 'last_week': {
      const thisMon = startOfWeekMonday(now);
      const lastMon = formatLocalDate(addDays(thisMon, -7));
      const lastSun = formatLocalDate(addDays(thisMon, -1));
      return {
        start: lastMon,
        endExclusive: endDateExclusive(lastSun),
        label: `上周(${lastMon}~${lastSun})`,
      };
    }

    case 'week_before_last': {
      const thisMon = startOfWeekMonday(now);
      const mon = formatLocalDate(addDays(thisMon, -14));
      const sun = formatLocalDate(addDays(thisMon, -8));
      return {
        start: mon,
        endExclusive: endDateExclusive(sun),
        label: `上上周(${mon}~${sun})`,
      };
    }

    case 'last_7_days': {
      const start = formatLocalDate(addDays(now, -6));
      return {
        start,
        endExclusive: endDateExclusive(today),
        label: `近7天(${start}~${today})`,
      };
    }

    case 'last_30_days': {
      const start = formatLocalDate(addDays(now, -29));
      return {
        start,
        endExclusive: endDateExclusive(today),
        label: `近30天(${start}~${today})`,
      };
    }

    case 'this_month': {
      const m = currentMonthKey(now);
      const { start } = monthDateRange(m);
      return {
        start,
        endExclusive: endDateExclusive(today),
        label: `${m}(至今)`,
      };
    }

    case 'last_month': {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const m = currentMonthKey(d);
      const { start, end } = monthDateRange(m);
      return { start, endExclusive: end, label: m };
    }

    case 'this_year': {
      const y = now.getFullYear();
      return {
        start: `${y}-01-01`,
        endExclusive: endDateExclusive(today),
        label: `${y}年(至今)`,
      };
    }

    case 'last_year': {
      const y = now.getFullYear() - 1;
      return {
        start: `${y}-01-01`,
        endExclusive: `${y + 1}-01-01`,
        label: `${y}年`,
      };
    }

    default: {
      const _exhaustive: never = period;
      throw new Error(`未知 relativePeriod: ${_exhaustive}`);
    }
  }
}

/** Zod / Tool schema 用的 relativePeriod 描述 */
export const RELATIVE_PERIOD_TOOL_DESC =
  '口语时间：today=今天, yesterday=昨天, this_week=本周, last_week=上周, week_before_last=上上周, last_7_days=近/前7天, last_30_days=近30天, this_month=本月至今, last_month=上月, this_year=今年至今, last_year=去年全年。优先于 month/year/startDate。';
