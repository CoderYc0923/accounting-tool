/**
 * MessageIntent — 区分「记账陈述」与「查账查询」
 * Strategy：先排除记账，再识别查账，避免「昨天花了50吃饭」被当成查账
 */
import {
  detectSpendingQueryIntent,
  type SpendingQueryIntent,
} from '../langchain/spendingQueryIntent.js';

export type MessageIntentKind = 'record_transaction' | 'spending_query' | 'general';

export interface MessageIntent {
  kind: MessageIntentKind;
  spendingQuery?: SpendingQueryIntent;
}

const QUERY_INDICATORS =
  /多少|多少钱|总计|合计|总共多少|一共多少|几块钱|花了多少|用了多少|消费多少|支出多少|查一下|查看|统计|汇总/;

const RECORD_VERBS =
  /花了|付了|买了|消费了|付款|记账|记一笔|报销|点了|下单|充值了|充了|发了|到账|收到|发工资|发薪|入账了|到了/;

/** 无金额但像记账的表述（槽位填充） */
const RECORD_HINT =
  /吃了|吃饭|中饭|午饭|早饭|晚饭|早餐|午餐|晚餐|记一笔|记账|买了|花了/;

/** 含具体金额且无查账问法的陈述 → 记账 */
export function isRecordTransactionStatement(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const hasAmount = /\d+(?:\.\d{1,2})?/.test(trimmed);
  const hasQuery = QUERY_INDICATORS.test(trimmed);
  const hasRecordVerb = RECORD_VERBS.test(trimmed);
  return hasAmount && hasRecordVerb && !hasQuery;
}

/** 无金额但含记账线索 → 低置信 record（槽位追问金额） */
export function isRecordLikeStatement(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || QUERY_INDICATORS.test(trimmed)) return false;
  if (isRecordTransactionStatement(trimmed)) return false;
  return RECORD_VERBS.test(trimmed) || RECORD_HINT.test(trimmed);
}

/**
 * 识别用户消息主意图
 * 记账陈述优先于查账（「昨天晚上花了50吃饭」→ record，非 spending_query）
 */
export function detectMessageIntent(message: string): MessageIntent {
  if (isRecordTransactionStatement(message)) {
    return { kind: 'record_transaction' };
  }

  const spendingQuery = detectSpendingQueryIntent(message);
  if (spendingQuery) {
    return { kind: 'spending_query', spendingQuery };
  }

  return { kind: 'general' };
}
