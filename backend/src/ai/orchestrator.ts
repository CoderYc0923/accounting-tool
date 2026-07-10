/**
 * AI Orchestrator — Agent 路由与降级链
 * 职责：统一入口分发 parse/chat/report/budget，模型失败时逐级降级
 * 调用方：routes/ai、aiService 薄门面
 */
import { runParseAgent, type ParsedTransactionResult } from './langchain/agents/parseAgent.js';
import { runChatAgent } from './langchain/agents/chatAgent.js';
import { runChatTurn } from './pipeline/index.js';
import { legacyChatTurn } from './kernel/legacyChatTurn.js';
import { env } from '../config/env.js';
import { runReportAgent, narrateReport } from './langchain/agents/reportAgent.js';
import type { ConsumptionReportData } from '../services/consumptionReportData.js';
import { runBudgetAgent, type BudgetAgentResult } from './langchain/agents/budgetAgent.js';
import { ensureSession } from './langchain/memory/prismaMessageHistory.js';
import { reindexUserTransactions } from './ragIndexer.js';
import {
  type ActionResult,
  toTransactionCreatedCompat,
} from './types/actionResults.js';

export type AiTaskType = 'parse' | 'chat' | 'report' | 'budget';

export interface OrchestratorMeta {
  usedFallback: boolean;
  task: AiTaskType;
}

export interface ChatOptions {
  sessionId?: string;
  fallbackToPlatform?: boolean;
}

export interface TransactionCreatedCompat {
  id: string;
  amount: number;
  categoryName: string;
  transactionDate: string;
  type: 'expense' | 'income';
}

export interface ChatResponse {
  reply: string;
  sessionId: string;
  ragAvailable: boolean;
  modelUsed: string;
  usedFallback: boolean;
  actionResults: ActionResult[];
  transactionCreated?: TransactionCreatedCompat;
}

export type BudgetSuggestion = BudgetAgentResult;

/** 解析记账文本（最终降级：aiService 关键词规则） */
export async function orchestrateParse(
  userId: string,
  text: string
): Promise<ParsedTransactionResult> {
  return runParseAgent(userId, text);
}

/** 对话助手（非流式） */
export async function orchestrateChat(
  userId: string,
  message: string,
  options?: ChatOptions
): Promise<ChatResponse> {
  const sessionId = await ensureSession(userId, options?.sessionId);

  const result = env.aiUseKernel
    ? env.aiUsePipeline
      ? await runChatTurn({
          userId,
          sessionId,
          message,
          fallbackToPlatform: options?.fallbackToPlatform,
        })
      : await legacyChatTurn({
          userId,
          sessionId,
          message,
          fallbackToPlatform: options?.fallbackToPlatform,
        })
    : await runChatAgent({
        userId,
        sessionId,
        message,
        fallbackToPlatform: options?.fallbackToPlatform,
      });
  const transactionCreated = toTransactionCreatedCompat(result.actionResults);

  return {
    reply: result.reply,
    sessionId: result.sessionId,
    ragAvailable: result.ragAvailable,
    modelUsed: result.modelUsed,
    usedFallback: result.usedFallback,
    actionResults: result.actionResults,
    ...(transactionCreated ? { transactionCreated } : {}),
  };
}

/** 对话助手（SSE 流式，当前为整段输出模拟流） */
export async function* orchestrateChatStream(
  userId: string,
  message: string,
  options?: ChatOptions
): AsyncGenerator<{
  type: string;
  content?: string;
  sessionId?: string;
  actionResults?: ActionResult[];
  transactionCreated?: TransactionCreatedCompat;
}> {
  const result = await orchestrateChat(userId, message, options);
  yield { type: 'session', sessionId: result.sessionId };
  const chunkSize = 20;
  for (let i = 0; i < result.reply.length; i += chunkSize) {
    yield { type: 'token', content: result.reply.slice(i, i + chunkSize) };
  }
  yield {
    type: 'done',
    content: result.reply,
    sessionId: result.sessionId,
    actionResults: result.actionResults,
    ...(result.transactionCreated ? { transactionCreated: result.transactionCreated } : {}),
  };
}

/** 消费报告 narrative（接收已聚合的 report 对象） */
export async function orchestrateReportNarrative(
  userId: string,
  report: ConsumptionReportData,
): Promise<string> {
  const { narrative } = await narrateReport(userId, report, { saveSummary: true });
  return narrative;
}

/** 预算建议 */
export async function orchestrateBudgetSuggestion(userId: string): Promise<BudgetSuggestion> {
  return runBudgetAgent(userId);
}

/** 用户交易 reindex */
export async function orchestrateReindex(userId: string): Promise<number> {
  const { indexed } = await reindexUserTransactions(userId);
  return indexed;
}

/** 消费报告（完整结果） */
export async function orchestrateReport(
  userId: string,
  period: string
) {
  return runReportAgent(userId, period);
}

/** 预算建议别名 */
export async function orchestrateBudget(userId: string): Promise<BudgetAgentResult> {
  return runBudgetAgent(userId);
}
