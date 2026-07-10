/**
 * topicExpiry — lastTopic TTL 判断
 */
import { env } from '../../../config/env.js';
import type { LastTopic } from '../../kernel/types.js';

export function isTopicExpired(lastTopic: LastTopic | undefined, now = new Date()): boolean {
  if (!lastTopic?.updatedAt) return true;
  const updated = new Date(lastTopic.updatedAt).getTime();
  const ttlMs = env.aiTopicTtlMinutes * 60_000;
  return now.getTime() - updated > ttlMs;
}
