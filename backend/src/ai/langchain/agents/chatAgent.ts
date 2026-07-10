/**
 * chatAgent — LangChain createToolCallingAgent + AgentExecutor
 * 职责：对话助手，组合 SQL Tools、写 Tools、RAG Tools 与 Prisma Memory
 */
import { AgentExecutor, createToolCallingAgent } from '@langchain/classic/agents';
import { createChatModelForUser } from '../models/modelFactory.js';
import { chatPrompt } from '../prompts/chat.js';
import { PrismaChatMessageHistory } from '../memory/prismaMessageHistory.js';
import { createChatTools } from '../tools/index.js';
import { createRagToolsForUser } from '../rag/retrievers.js';
import { isChromaAvailable } from '../rag/vectorStore.js';
import { env } from '../../../config/env.js';
import { logger } from '../../../utils/logger.js';
import {
  parseActionResultsFromSteps,
  type ActionResult,
} from '../../types/actionResults.js';
import {
  replyClaimsZeroSpending,
  stepsUsedAggregationTool,
  type AgentIntermediateStep,
} from '../agentSteps.js';
import { detectMessageIntent } from '../../parse/messageIntent.js';
import type { SpendingQueryIntent } from '../spendingQueryIntent.js';
import { formatSpendingSummaryReply } from '../spendingQueryReply.js';
import {
  fetchMonthlySpendingSummary,
  type FetchMonthlySpendingParams,
} from '../tools/getMonthlySpendingSummary.js';

export interface ChatAgentInput {
  userId: string;
  sessionId: string;
  message: string;
  fallbackToPlatform?: boolean;
}

export interface ChatAgentResult {
  reply: string;
  sessionId: string;
  ragAvailable: boolean;
  modelUsed: string;
  usedFallback: boolean;
  actionResults: ActionResult[];
}

function buildSqlOnlyFallbackReply(message: string): string {
  return `AI 模型暂不可用。您的问题「${message.slice(0, 50)}」需要 AI 协助，请稍后重试或配置 ZHIPU_API_KEY / DeepSeek BYOK Key。`;
}

function intentToFetchParams(intent: SpendingQueryIntent): FetchMonthlySpendingParams {
  return {
    relativePeriod: intent.relativePeriod,
    month: intent.month,
    year: intent.year,
    type: intent.type,
  };
}

function summaryHasPositiveTotal(
  summary: Awaited<ReturnType<typeof fetchMonthlySpendingSummary>>
): boolean {
  if (summary.type === 'both') {
    return summary.expense.total > 0 || summary.income.total > 0;
  }
  return summary.total > 0;
}

/** 查账意图：LLM 未调 Tool 或错误返回 0 时，用 SQL 结果覆盖回复 */
async function enforceSpendingQueryReply(
  userId: string,
  message: string,
  sessionId: string,
  reply: string,
  steps: AgentIntermediateStep[] | undefined
): Promise<string> {
  const intent = detectMessageIntent(message);
  if (intent.kind !== 'spending_query' || !intent.spendingQuery) return reply;

  const spendingIntent = intent.spendingQuery;

  const usedAggregation = stepsUsedAggregationTool(steps);
  const summary = await fetchMonthlySpendingSummary(userId, intentToFetchParams(spendingIntent));

  if (!usedAggregation) {
    logger.warn(
      { userId, sessionId, message: message.slice(0, 80) },
      'spending_query_tool_skipped'
    );
    return formatSpendingSummaryReply(summary);
  }

  if (replyClaimsZeroSpending(reply) && summaryHasPositiveTotal(summary)) {
    logger.warn(
      {
        userId,
        sessionId,
        message: message.slice(0, 80),
        sqlTotal: summary.type === 'both' ? summary.expense.total : summary.total,
      },
      'spending_query_wrong_zero'
    );
    return formatSpendingSummaryReply(summary);
  }

  return reply;
}

export async function runChatAgent(input: ChatAgentInput): Promise<ChatAgentResult> {
  const { userId, sessionId, message } = input;
  const ragAvailable = await isChromaAvailable();
  const messageIntent = detectMessageIntent(message);
  const spendingIntent = messageIntent.spendingQuery;

  const { model, modelId, usedFallback, fallbackReason } = await createChatModelForUser(userId, {
    forcePlatform: input.fallbackToPlatform,
  });

  if (!model) {
    if (spendingIntent) {
      const summary = await fetchMonthlySpendingSummary(userId, intentToFetchParams(spendingIntent));
      return {
        reply: formatSpendingSummaryReply(summary),
        sessionId,
        ragAvailable,
        modelUsed: 'sql-fallback',
        usedFallback: true,
        actionResults: [],
      };
    }
    return {
      reply: buildSqlOnlyFallbackReply(message),
      sessionId,
      ragAvailable,
      modelUsed: 'none',
      usedFallback: true,
      actionResults: [],
    };
  }

  const chatTools = createChatTools(userId);
  const ragTools = ragAvailable ? await createRagToolsForUser(userId) : [];
  const tools = [...chatTools, ...ragTools];

  const ragNotice = ragAvailable
    ? '语义检索可用。'
    : '语义检索（RAG）当前不可用，请仅使用 SQL 工具查询数据。';

  const history = new PrismaChatMessageHistory(sessionId, userId);
  const chatHistory = await history.getRecentMessages(env.aiChatMemoryWindow);

  try {
    const agent = createToolCallingAgent({
      llm: model,
      tools,
      prompt: chatPrompt,
    });

    const executor = new AgentExecutor({
      agent,
      tools,
      maxIterations: 8,
      returnIntermediateSteps: true,
    });

    const result = await executor.invoke({
      input: message,
      chat_history: chatHistory,
      ragNotice,
    });

    const intermediateSteps = result.intermediateSteps as AgentIntermediateStep[] | undefined;
    let reply = typeof result.output === 'string' ? result.output : String(result.output);
    reply = await enforceSpendingQueryReply(userId, message, sessionId, reply, intermediateSteps);

    const actionResults = parseActionResultsFromSteps(intermediateSteps);

    await history.addUserMessage(message);
    await history.addAIMessage(reply);

    return {
      reply,
      sessionId,
      ragAvailable,
      modelUsed: modelId,
      usedFallback: usedFallback,
      actionResults,
    };
  } catch (err) {
    logger.error({ err, userId, sessionId }, 'chatAgent 执行失败');

    if (spendingIntent) {
      try {
        const summary = await fetchMonthlySpendingSummary(
          userId,
          intentToFetchParams(spendingIntent)
        );
        const reply = formatSpendingSummaryReply(summary);
        await history.addUserMessage(message);
        await history.addAIMessage(reply);
        return {
          reply,
          sessionId,
          ragAvailable,
          modelUsed: modelId,
          usedFallback: true,
          actionResults: [],
        };
      } catch (fallbackErr) {
        logger.error({ err: fallbackErr, userId, sessionId }, '查账 SQL 兜底失败');
      }
    }

    const fallbackReply =
      fallbackReason ??
      '对话处理出错，请稍后重试。您可尝试更具体的问题，如「本月餐饮支出多少」。';
    return {
      reply: fallbackReply,
      sessionId,
      ragAvailable,
      modelUsed: modelId,
      usedFallback: true,
      actionResults: [],
    };
  }
}
