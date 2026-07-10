/** 将 YYYY-MM 转为 [start, end) 日期范围，避免 WHERE 中使用 DATE_FORMAT 导致索引失效 */
export function monthDateRange(month: string): { start: string; end: string } {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const mon = Number(monthStr);
  const start = `${month}-01`;
  const end =
    mon === 12
      ? `${year + 1}-01-01`
      : `${year}-${String(mon + 1).padStart(2, '0')}-01`;
  return { start, end };
}
