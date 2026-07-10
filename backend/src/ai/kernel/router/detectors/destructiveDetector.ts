/**
 * destructiveDetector — 删改类写操作检测
 */
const DELETE_TX_RE = /(?:删(?:除|掉|了)|去掉|撤销).*(?:账单|记录|交易|这笔|那笔)|(?:删(?:除|掉|了)|去掉).+\d/;
const UPDATE_TX_RE = /(?:改(?:成|为)|修改|换成|更新).*(?:账单|记录|交易|金额|备注)|把.+改(?:成|为)\s*\d/;
const DELETE_CAT_RE = /删(?:除|掉|了).*(?:类目|分类)/;

export type DestructiveKind = 'delete_transaction' | 'update_transaction' | 'delete_category';

export function detectDestructiveIntent(message: string): DestructiveKind | null {
  const text = message.trim();
  if (DELETE_CAT_RE.test(text)) return 'delete_category';
  if (DELETE_TX_RE.test(text)) return 'delete_transaction';
  if (UPDATE_TX_RE.test(text)) return 'update_transaction';
  return null;
}

export function extractSearchHint(message: string): string {
  return message
    .replace(/^(?:请)?(?:帮)?我?(?:把)?/u, '')
    .replace(/(?:删(?:除|掉|了)|去掉|撤销|改(?:成|为)|修改|换成|更新)/u, '')
    .replace(/(?:账单|记录|交易|这笔|那笔|金额|备注)/gu, '')
    .trim();
}

export function extractUpdateAmount(message: string): number | undefined {
  const m = message.match(/(?:改(?:成|为)|换成|设为)\s*(\d+(?:\.\d{1,2})?)/);
  return m ? Number(m[1]) : undefined;
}

export function extractCategoryNameForDelete(message: string): string | undefined {
  const m = message.match(/删(?:除|掉|了)\s*(?:类目|分类)?[「"']?([^」"'\s]+)[」"']?/);
  return m?.[1]?.trim();
}
