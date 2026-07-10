/** 将输入解析为 Date，无效时返回 Invalid Date */
function toDate(input: string | Date): Date {
  if (input instanceof Date) return input;
  const normalized = input.includes('T') ? input : `${input}T00:00:00`;
  return new Date(normalized);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 仅日期：YYYY/MM/DD */
export function formatDateOnly(input: string | Date): string {
  const d = toDate(input);
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
}

/** 日期时间：YYYY/MM/DD HH:mm:ss（24 小时制） */
export function formatDateTime(input: string | Date): string {
  const d = toDate(input);
  return `${formatDateOnly(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
