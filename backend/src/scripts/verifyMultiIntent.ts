/**
 * 复合语句 ad-hoc 验证脚本
 * 用法: npx tsx src/scripts/verifyMultiIntent.ts
 */
import { buildExecutionPlan } from '../ai/pipeline/planner/buildExecutionPlan.js';
import { segmentMessage } from '../ai/pipeline/planner/segmentMessage.js';
import { routeIntentRules } from '../ai/kernel/router/intentRouter.js';

const CASES = [
  '今天中午花了7元吃饭，下午喝了杯咖啡花了6块',
  '昨天和今天都喝了下午茶都花了30',
  '昨天下午茶花了30，今天下午茶花了30',
  '昨天下午茶30，今天下午茶30',
  '昨天午饭35，本月花了多少',
  '今天奶茶花了7元',
];

async function main() {
  const resolved = {
    sessionId: 'verify',
    entry: 'quick_ask' as const,
    isFollowUp: false,
    isAmbiguous: false,
    topicExpired: false,
    recentMessages: [],
  };

  for (const message of CASES) {
    console.log('\n' + '='.repeat(60));
    console.log('输入:', message);
    console.log('-'.repeat(60));

    const segs = segmentMessage(message);
    console.log('切分:', segs.map((s) => s.text).join(' | '));
    if (segs.some((s) => s.inheritedTemporal)) {
      console.log('继承:', segs.filter((s) => s.inheritedTemporal).map((s) => s.text));
    }

    for (const seg of segs) {
      const r = routeIntentRules(seg.text, {});
      console.log(`  段路由 [${seg.text.slice(0, 20)}…] → ${r.kind} (${r.confidence})`);
    }

    const plan = await buildExecutionPlan('verify-user', message, {}, resolved);
    console.log(`Plan: mode=${plan.mode} source=${plan.plannerSource} steps=${plan.steps.length}`);
    for (const step of plan.steps) {
      console.log(
        `  [${step.index}] ${step.intent.kind} (${step.intent.confidence}) status=${step.status} text="${step.sourceText}"`
      );
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
