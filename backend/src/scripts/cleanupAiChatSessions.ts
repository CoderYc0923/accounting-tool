/**
 * 清理超保留期的 AI 对话会话（按 updated_at 判断）。
 * 关联消息通过外键 ON DELETE CASCADE 自动删除。
 *
 * 用法（在 backend/ 目录）:
 *   npm run ai:cleanup-sessions
 *
 * 环境变量 AI_CHAT_RETENTION_DAYS（默认 90，0=禁用）
 */
import prisma from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

async function main(): Promise<void> {
  const retentionDays = env.aiChatRetentionDays;

  if (retentionDays === 0) {
    logger.info('AI_CHAT_RETENTION_DAYS=0，跳过 AI 会话清理');
    return;
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - retentionDays);

  const result = await prisma.ai_chat_sessions.deleteMany({
    where: { updated_at: { lt: cutoff } },
  });

  logger.info(
    { deleted: result.count, retentionDays, cutoff: cutoff.toISOString() },
    'AI 会话清理完成',
  );
}

main()
  .catch((err) => {
    logger.error({ err }, 'AI 会话清理失败');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
