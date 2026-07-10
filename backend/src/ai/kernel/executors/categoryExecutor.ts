/**
 * categoryExecutor — 类目创建（缺字段 slot / 完整 preview）
 */
import { createCategory } from '../../../services/categoryService.js';
import { extractCategoryCreateFields } from '../router/detectors/categoryDetector.js';
import type { ExecutionResult } from '../types.js';

export async function executeCategoryCreate(userId: string, message: string): Promise<ExecutionResult> {
  const { name, type } = extractCategoryCreateFields(message);
  const missing: string[] = [];
  if (!name) missing.push('name');
  if (!type) missing.push('type');

  if (missing.length > 0) {
    return {
      success: false,
      action: 'category_created',
      gateDecision: 'slot_fill',
      missing,
      error: '请补充类目信息',
    };
  }

  return {
    success: false,
    action: 'category_created',
    gateDecision: 'preview',
    preview: { name, type, icon: undefined, color: undefined },
    error: 'awaiting_confirmation',
  };
}

export async function executeCategoryFromPreview(
  userId: string,
  preview: Record<string, unknown>
): Promise<ExecutionResult> {
  const name = String(preview.name ?? '').trim();
  const type = preview.type as 'expense' | 'income' | undefined;
  if (!name || !type) {
    return {
      success: false,
      action: 'category_created',
      gateDecision: 'rejected',
      error: 'invalid_preview',
    };
  }

  const created = await createCategory(userId, {
    name,
    type,
    icon: preview.icon as string | undefined,
    color: preview.color as string | undefined,
  });

  return {
    success: true,
    action: 'category_created',
    gateDecision: 'executed',
    data: created as unknown as Record<string, unknown>,
  };
}
