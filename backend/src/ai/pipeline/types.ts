/**
 * Pipeline — 阶段间共享类型（Memory / Intent / Execute / Output / Persist）
 */
import type { BaseMessage } from '@langchain/core/messages';
import type { RelativePeriod } from '../../utils/spendingPeriod.js';
import type {
  ChatTurnInput,
  ChatTurnResult,
  ConversationState,
  IntentKind,
  LastTopic,
  LastTopicIntent,
  RoutedIntent,
  SpendingDetailParams,
} from '../kernel/types.js';

export type PipelineEntry = 'ai_tab' | 'quick_ask';

export interface ResolvedContext {
  sessionId: string;
  entry: PipelineEntry;
  lastTopic?: LastTopic;
  isFollowUp: boolean;
  isAmbiguous: boolean;
  topicExpired: boolean;
  recentMessages: BaseMessage[];
  rollingSummary?: string;
  inheritedPeriod?: {
    relativePeriod?: RelativePeriod;
    month?: string;
    year?: string;
  };
  inheritedCategory?: string;
}

export interface PipelineTurnInput extends ChatTurnInput {
  entry?: PipelineEntry;
}

export type PipelineTurnResult = ChatTurnResult;

export interface PipelineContext {
  userId: string;
  sessionId: string;
  message: string;
  entry: PipelineEntry;
  state: ConversationState;
  resolved: ResolvedContext;
  intent: RoutedIntent;
  fallbackToPlatform?: boolean;
}

export type {
  ChatTurnInput,
  ChatTurnResult,
  ConversationState,
  IntentKind,
  LastTopic,
  LastTopicIntent,
  RoutedIntent,
  SpendingDetailParams,
};
