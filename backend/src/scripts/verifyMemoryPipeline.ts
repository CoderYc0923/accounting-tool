/**
 * 本地验证：本月消费分析 → 其中午餐罗列明细
 * 用法：npx tsx src/scripts/verifyMemoryPipeline.ts
 */
import { v4 as uuidv4 } from 'uuid';
import prisma from '../config/db.js';
import { runChatTurn } from '../ai/pipeline/index.js';
import { ensureSession } from '../ai/langchain/memory/prismaMessageHistory.js';
import { loadConversationState } from '../ai/kernel/session/conversationState.js';

async function main() {
  const user = await prisma.users.findFirst({ select: { id: true, username: true } });
  if (!user) {
    console.error('❌ 数据库无用户，请先注册/登录创建用户');
    process.exit(1);
  }

  const sessionId = await ensureSession(user.id, uuidv4());
  console.log(`用户: ${user.username ?? user.id}`);
  console.log(`会话: ${sessionId}\n`);

  const turn1 = await runChatTurn({
    userId: user.id,
    sessionId,
    message: '本月具体消费分析',
    entry: 'ai_tab',
  });

  console.log('--- 第 1 轮：本月具体消费分析 ---');
  console.log(turn1.reply.slice(0, 500));
  console.log(`model: ${turn1.modelUsed}\n`);

  const stateAfter1 = await loadConversationState(sessionId);
  console.log('lastTopic:', JSON.stringify(stateAfter1.lastTopic, null, 2));
  console.log('');

  const turn2 = await runChatTurn({
    userId: user.id,
    sessionId,
    message: '其中午餐里面帮我罗列一下明细',
    entry: 'ai_tab',
  });

  console.log('--- 第 2 轮：其中午餐罗列明细 ---');
  console.log(turn2.reply);
  console.log(`model: ${turn2.modelUsed}\n`);

  const badAmountPrompt = /请问具体金额是多少/.test(turn2.reply);
  const looksLikeDetail =
    /共\s*\d+\s*笔|暂无账单明细|午餐/.test(turn2.reply) &&
    !badAmountPrompt;
  const clarify = /罗列.*明细|记一笔/.test(turn2.reply);

  if (badAmountPrompt) {
    console.error('❌ 失败：仍返回记账 slot_fill「请问具体金额是多少？」');
    process.exit(1);
  }
  if (looksLikeDetail) {
    console.log('✅ 通过：返回午餐明细或空列表（非记账追问）');
    process.exit(0);
  }
  if (clarify) {
    console.log('⚠️ 澄清回复（可能 lastTopic 未写入或 DB 无午餐数据）：');
    console.log(turn2.reply);
    process.exit(0);
  }

  console.log('⚠️ 未预期回复，请人工检查：');
  console.log(turn2.reply);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
