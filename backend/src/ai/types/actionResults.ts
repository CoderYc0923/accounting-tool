/**
 * 对话写操作 actionResults 类型与 intermediateSteps 解析
 */
export type ActionType =
  | 'transaction_created'
  | 'transaction_updated'
  | 'transaction_deleted'
  | 'budget_set'
  | 'budget_applied'
  | 'backup_created'
  | 'category_created'
  | 'category_updated'
  | 'category_deleted'
  | 'family_created'
  | 'family_joined'
  | 'family_member_removed';

export interface ActionResult {
  action: ActionType;
  success: boolean;
  data?: Record<string, unknown>;
  preview?: Record<string, unknown>;
  missing?: string[];
  error?: string;
}

export interface ToolActionPayload {
  success: boolean;
  action: ActionType;
  data?: Record<string, unknown>;
  preview?: Record<string, unknown>;
  missing?: string[];
  error?: string;
}

/** Tool 统一 JSON 返回 */
export function toolResult(payload: ToolActionPayload): string {
  return JSON.stringify(payload);
}

interface IntermediateStep {
  action?: { tool?: string };
  observation?: unknown;
}

/** 从 AgentExecutor intermediateSteps 提取 actionResults */
export function parseActionResultsFromSteps(steps: IntermediateStep[] | undefined): ActionResult[] {
  if (!steps?.length) return [];
  const results: ActionResult[] = [];
  for (const step of steps) {
    const raw = step.observation;
    if (typeof raw !== 'string') continue;
    try {
      const parsed = JSON.parse(raw) as ToolActionPayload;
      if (parsed.action && typeof parsed.success === 'boolean') {
        results.push({
          action: parsed.action,
          success: parsed.success,
          data: parsed.data,
          preview: parsed.preview,
          missing: parsed.missing,
          error: parsed.error,
        });
      }
    } catch {
      /* 非 JSON observation 忽略 */
    }
  }
  return results;
}

/** 兼容 Phase 1 顶层 transactionCreated */
export function toTransactionCreatedCompat(results: ActionResult[]) {
  const hit = results.find((r) => r.action === 'transaction_created' && r.success && r.data);
  if (!hit?.data) return undefined;
  return {
    id: String(hit.data.id ?? ''),
    amount: Number(hit.data.amount ?? 0),
    categoryName: String(hit.data.categoryName ?? ''),
    transactionDate: String(hit.data.transactionDate ?? ''),
    type: (hit.data.type as 'expense' | 'income') ?? 'expense',
  };
}
