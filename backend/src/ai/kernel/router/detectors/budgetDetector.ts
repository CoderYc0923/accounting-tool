/**
 * budgetDetector — 预算设置检测
 */
const BUDGET_RE = /预算|总预算|月度预算|设(?:置|为).*\d|每月.*\d+元/;

export function detectBudgetIntent(message: string): boolean {
  return BUDGET_RE.test(message.trim());
}

export function extractBudgetAmounts(message: string): {
  totalAmount?: number;
  categoryBudgets: Array<{ categoryName: string; amount: number }>;
} {
  const categoryBudgets: Array<{ categoryName: string; amount: number }> = [];
  let totalAmount: number | undefined;

  const totalMatch = message.match(/(?:总|月度)?预算\s*(?:设(?:为|置)|是|)\s*(\d+(?:\.\d{1,2})?)/);
  if (totalMatch) totalAmount = Number(totalMatch[1]);

  const catMatches = message.matchAll(/([^\s，,、]{1,8})(?:预算|每月)?\s*(?:设(?:为|置)|是|)\s*(\d+(?:\.\d{1,2})?)/g);
  for (const m of catMatches) {
    const name = m[1].replace(/把|的|类/g, '').trim();
    if (name && name !== '总' && name !== '月度' && !/预算/.test(name)) {
      categoryBudgets.push({ categoryName: name, amount: Number(m[2]) });
    }
  }

  return { totalAmount, categoryBudgets };
}

export function extractBudgetMonth(message: string): string | undefined {
  const m = message.match(/(\d{4}-\d{2})/);
  return m?.[1];
}
