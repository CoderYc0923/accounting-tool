/**
 * 用户 AI 偏好（记账确认等）
 */
import prisma from '../../../config/db.js';

const cache = new Map<string, { alwaysConfirmRecord: boolean; expiresAt: number }>();
const CACHE_TTL_MS = 60_000;

export async function getUserAlwaysConfirmRecord(userId: string): Promise<boolean> {
  const cached = cache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.alwaysConfirmRecord;
  }

  try {
    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { ai_always_confirm_record: true },
    });
    const value = user?.ai_always_confirm_record === true;
    cache.set(userId, { alwaysConfirmRecord: value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  } catch {
    return false;
  }
}

/** 测试用 */
export function resetUserAiPreferenceCache(): void {
  cache.clear();
}
