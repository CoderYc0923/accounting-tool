/**
 * 从记账原文提取可学习短语（实体/品牌），剥离金额日期与记账动词
 */
const AMOUNT_RE = /[+-]?\d+(?:\.\d{1,2})?\s*元?/g;
const DATE_RE = /大前天|前天|昨天|昨晚|昨夜|昨天晚上|昨日|今天|今日|今早|今晚|今天晚上|刚才|刚刚|\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?/g;
const RECORD_VERB_RE = /花了|付了|买了|消费了|付款|记账|记一笔|报销|点了|下单|充值了|充了|发了|到账|收到|发工资|发薪|入账了|到了/g;
const STOP_PHRASES = new Set([
  '今天', '昨天', '前天', '今晚', '早上', '中午', '下午', '晚上',
  '吃饭', '用餐', '花了', '付了', '买了', '消费', '记账', '记一笔',
  '多少', '块钱', '元', '块',
]);

export function extractLearnablePhrase(text: string, note?: string): string | null {
  let working = note?.trim() || text.trim();
  if (!working) return null;

  working = working
    .replace(AMOUNT_RE, ' ')
    .replace(DATE_RE, ' ')
    .replace(RECORD_VERB_RE, ' ')
    .replace(/[，,。.!！?？；;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!working) return null;

  const candidate = working
    .split(/\s+/)
    .filter(Boolean)
    .join('')
    .replace(/^(吃|喝|买|去|用)+/, '')
    .trim();
  if (candidate.length < 2 || candidate.length > 30) return null;
  if (STOP_PHRASES.has(candidate)) return null;
  if (/^\d+$/.test(candidate)) return null;

  return candidate;
}
