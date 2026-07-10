/**
 * categoryDetector — 类目创建检测
 */
const CREATE_CAT_RE = /(?:新建|添加|创建|增加)(?:一个)?(?:类目|分类)/;

export function detectCategoryCreateIntent(message: string): boolean {
  return CREATE_CAT_RE.test(message.trim());
}

export function extractCategoryCreateFields(message: string): {
  name?: string;
  type?: 'expense' | 'income';
} {
  let name: string | undefined;
  const quoted = message.match(/[「"']([^」"']+)[」"']/);
  if (quoted) {
    name = quoted[1].trim();
  } else {
    const m = message.match(/(?:类目|分类)(?:叫|名为|是)?\s*([^\s，,、]{1,20})/);
    name = m?.[1]?.trim();
  }

  let type: 'expense' | 'income' | undefined;
  if (/收入|进账|工资/.test(message)) type = 'income';
  else if (/支出|消费/.test(message)) type = 'expense';

  return { name, type };
}
