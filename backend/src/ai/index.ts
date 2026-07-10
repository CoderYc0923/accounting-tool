/**
 * AI 模块统一导出
 * 职责：对外暴露 orchestrator、Agent 类型、Key Vault、RAG 索引 API
 * 调用方：routes/ai、services/aiService 薄门面
 */

// Orchestrator
export {
  orchestrateParse,
  orchestrateChat,
  orchestrateChatStream,
  orchestrateReport,
  orchestrateReportNarrative,
  orchestrateBudget,
  orchestrateBudgetSuggestion,
  orchestrateReindex,
  type AiTaskType,
  type OrchestratorMeta,
  type ChatOptions,
  type ChatResponse,
  type BudgetSuggestion,
} from './orchestrator.js';

export { runChatTurn } from './pipeline/index.js';

// Agent 类型
export type { ParsedTransactionResult, ParsedTransaction } from './langchain/agents/parseAgent.js';
export type { ChatAgentInput, ChatAgentResult } from './langchain/agents/chatAgent.js';
export type { ReportAgentResult } from './langchain/agents/reportAgent.js';
export type {
  BudgetAgentResult,
  BudgetSuggestionItem,
} from './langchain/agents/budgetAgent.js';

// Key Vault（BYOK）
export { encryptApiKey, decryptApiKey, maskApiKey } from './keyVault.js';

// Model
export { createChatModelForUser, type AiModelId, type CreateModelResult } from './langchain/models/modelFactory.js';

// RAG Indexer
export {
  indexTransaction,
  indexTransactionById,
  removeTransactionIndex,
  reindexUserTransactions,
  indexReportSummary,
  indexFinancialKnowledge,
  transactionDocId,
  reportDocId,
} from './ragIndexer.js';

// RAG 状态
export { isChromaAvailable, RAG_COLLECTIONS } from './langchain/rag/vectorStore.js';

// Memory（供路由直接创建会话历史）
export { PrismaChatMessageHistory } from './langchain/memory/prismaMessageHistory.js';

// Agents（供高级调用方直接使用）
export { runParseAgent } from './langchain/agents/parseAgent.js';
export { runChatAgent } from './langchain/agents/chatAgent.js';
export { runReportAgent } from './langchain/agents/reportAgent.js';
export { runBudgetAgent } from './langchain/agents/budgetAgent.js';
