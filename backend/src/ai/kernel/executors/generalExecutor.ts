/**
 * GeneralExecutor — 降级至原 chatAgent（复杂对话 / LLM Tool）
 */
import { runChatAgent, type ChatAgentInput, type ChatAgentResult } from '../../langchain/agents/chatAgent.js';

export async function executeGeneral(input: ChatAgentInput): Promise<ChatAgentResult> {
  return runChatAgent(input);
}
