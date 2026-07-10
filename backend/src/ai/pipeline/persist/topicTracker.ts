/**
 * topicTracker — 成功后写回 lastTopic
 */
import type {
  ConversationState,
  ExecutionResult,
  LastTopic,
  RoutedIntent,
} from '../../kernel/types.js';

function spendingIntentFromRouted(intent: RoutedIntent): LastTopic['intent'] {
  if (intent.kind === 'spending_detail') return 'spending_detail';
  const text = intent.sourceText;
  if (/分析|结构|占比|排名/.test(text)) return 'spending_analysis';
  return 'spending_query';
}

export function updateLastTopicFromIntent(
  state: ConversationState,
  intent: RoutedIntent,
  results: ExecutionResult[]
): ConversationState {
  const success = results.some((r) => r.success && r.gateDecision === 'executed');
  if (!success) return state;

  if (intent.kind === 'spending_query' && intent.spendingQuery) {
    const sq = intent.spendingQuery;
    const topic: LastTopic = {
      intent: spendingIntentFromRouted(intent),
      relativePeriod: sq.relativePeriod,
      month: sq.month,
      year: sq.year,
      updatedAt: new Date().toISOString(),
    };
    return { ...state, lastTopic: topic };
  }

  if (intent.kind === 'spending_detail' && intent.spendingDetail) {
    const sd = intent.spendingDetail;
    const topic: LastTopic = {
      intent: 'spending_detail',
      relativePeriod: sd.relativePeriod,
      month: sd.month,
      year: sd.year,
      category: sd.categoryName,
      updatedAt: new Date().toISOString(),
    };
    return { ...state, lastTopic: topic };
  }

  return state;
}
