/**
 * segmentMessage — 规则切分用户消息为多段
 */
import { extractAmountFromText } from '../../parse/amountExtractor.js';
import { resolveTemporalContext } from '../../parse/temporalContext.js';
import type { Segment } from './types.js';

const STRONG_SPLIT_RE = /[，,；;。！？\n]+/;
const WEAK_PREFIX_RE = /^(然后|还有|另外|以及)/;

const DATE_MARKER_RE = /今天|今日|昨天|昨日|前天|大前天|\d{4}[-/.年]\d{1,2}/;
const DATE_TOKEN_RE = /大前天|前天|昨天|昨日|今天|今日/g;
const DATE_CONJUNCTION_HEAD_RE =
  /^(?:(?:大前天|前天|昨天|昨日|今天|今日)(?:和|与|及|、))+(?:大前天|前天|昨天|昨日|今天|今日)都?/;
const PERIOD_QUERY_RE = /本月|上月|上周|本周|这周|今年|去年|近\d+天/;
const QUERY_INDICATORS =
  /多少|多少钱|总计|合计|总共多少|一共多少|几块钱|花了多少|用了多少|消费多少|支出多少|查一下|查看|统计|汇总/;
const RECORD_COMPOUND_RE = /花了|付了|买了|喝了|消费了|记账|记一笔/;

function splitByPunctuation(message: string): string[] {
  return message
    .split(STRONG_SPLIT_RE)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitWeakConnectors(parts: string[]): string[] {
  const result: string[] = [];
  for (const part of parts) {
    const m = part.match(WEAK_PREFIX_RE);
    if (m && part.length > m[0].length) {
      const rest = part.slice(m[0].length).trim();
      if (rest) result.push(rest);
    } else {
      result.push(part);
    }
  }
  return result;
}

function extractDatePrefix(text: string): string | undefined {
  if (/今天|今日/.test(text)) return '今天';
  if (/昨天|昨日/.test(text)) return '昨天';
  if (/前天/.test(text) && !/大前天/.test(text)) return '前天';
  if (/大前天/.test(text)) return '大前天';
  const iso = text.match(/(\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2})/);
  if (iso) return iso[1];
  return undefined;
}

function normalizeDateWord(word: string): string {
  if (/昨日/.test(word)) return '昨天';
  if (/今日/.test(word)) return '今天';
  return word;
}

/** 提取句首「昨天和今天」类并列日期 */
function extractConjunctionDates(message: string): string[] | null {
  const head = message.match(DATE_CONJUNCTION_HEAD_RE);
  if (!head) return null;

  const dates: string[] = [];
  const tokenRe = /大前天|前天|昨天|昨日|今天|今日/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(head[0])) !== null) {
    const normalized = normalizeDateWord(match[0]);
    if (!dates.includes(normalized)) dates.push(normalized);
  }
  return dates.length >= 2 ? dates : null;
}

/** 提取并列日期后的共享记账描述（去掉金额尾部） */
function extractSharedRecordCore(message: string): string {
  let rest = message.replace(DATE_CONJUNCTION_HEAD_RE, '');
  rest = rest.replace(
    /都?(?:各)?(?:花了|付了|消费了)\s*\d+(?:\.\d{1,2})?\s*(?:元|块|块钱)?\s*$/,
    ''
  );
  return rest.replace(/都$/g, '').trim();
}

/**
 * 无标点双日期合并句：「昨天和今天都喝了下午茶都花了30」
 * → 昨天喝了下午茶花了30 | 今天喝了下午茶花了30
 */
export function splitMultiDateCompound(message: string): Segment[] | null {
  if (STRONG_SPLIT_RE.test(message)) return null;
  if (!RECORD_COMPOUND_RE.test(message)) return null;

  const dates = extractConjunctionDates(message);
  if (!dates || dates.length < 2) return null;

  const { amount } = extractAmountFromText(message);
  if (amount <= 0) return null;

  const core = extractSharedRecordCore(message);
  if (!core) return null;

  return dates.map((date, index) => ({
    index,
    text: `${date}${core}花了${amount}`,
  }));
}

/** 段间继承日期：后段无显式日期时补前段日期词 */
export function applyTemporalInheritance(rawParts: string[]): Segment[] {
  let lastDatePrefix = '';
  const segments: Segment[] = [];

  for (let i = 0; i < rawParts.length; i++) {
    const part = rawParts[i];
    const hasDate = DATE_MARKER_RE.test(part);

    if (hasDate) {
      const prefix = extractDatePrefix(part);
      if (prefix) lastDatePrefix = prefix;
      segments.push({ index: i, text: part });
      continue;
    }

    if (lastDatePrefix) {
      const shouldSkipInherit =
        PERIOD_QUERY_RE.test(part) || QUERY_INDICATORS.test(part);
      if (shouldSkipInherit) {
        segments.push({ index: i, text: part });
        continue;
      }
      segments.push({
        index: i,
        text: `${lastDatePrefix}${part}`,
        inheritedTemporal: true,
      });
      continue;
    }

    segments.push({ index: i, text: part });
  }

  return segments;
}

/** 将用户消息切分为 Segment 列表 */
export function segmentMessage(message: string): Segment[] {
  const trimmed = message.trim();
  if (!trimmed) return [];

  const multiDate = splitMultiDateCompound(trimmed);
  if (multiDate && multiDate.length >= 2) {
    return multiDate;
  }

  const parts = splitWeakConnectors(splitByPunctuation(trimmed));
  if (parts.length <= 1) {
    return [{ index: 0, text: trimmed }];
  }

  return applyTemporalInheritance(parts);
}

/** 检测文本是否含显式相对日期（供路由继承判断） */
export function hasExplicitDateMarker(text: string): boolean {
  return DATE_MARKER_RE.test(text);
}

/** 从文本解析记账日期（供段间继承校验） */
export function segmentTransactionDate(text: string, now = new Date()): string {
  return resolveTemporalContext(text, now).transactionDate;
}
