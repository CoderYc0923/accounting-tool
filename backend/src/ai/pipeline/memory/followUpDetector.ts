/**
 * followUpDetector — 指代词与跟进句检测
 */
const FOLLOW_UP_RE =
  /其中|刚才|上面|前述|那个|这笔|那笔|继续|还有呢|然后呢|再查|再看|同样|也是/;

const DETAIL_FOLLOW_RE = /其中|刚才|上面|那|继续/;

export function detectFollowUp(message: string): boolean {
  return FOLLOW_UP_RE.test(message.trim());
}

export function hasDetailFollowUp(message: string): boolean {
  const text = message.trim();
  return DETAIL_FOLLOW_RE.test(text) || /^那[\u4e00-\u9fa5]/.test(text);
}
