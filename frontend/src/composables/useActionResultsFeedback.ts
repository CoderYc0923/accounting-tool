import { showSuccessToast } from 'vant';
import { invalidateDashboardCache } from '@/composables/useDashboardCache';
import { showInviteCodeDialog } from '@/composables/useInviteCodeDialog';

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

function toastForAction(result: ActionResult) {
  const d = result.data ?? {};
  switch (result.action) {
    case 'transaction_created':
      showSuccessToast(`已记账 ¥${d.amount} · ${d.categoryName}`);
      invalidateDashboardCache();
      break;
    case 'transaction_updated':
      showSuccessToast('账单已更新');
      invalidateDashboardCache();
      break;
    case 'transaction_deleted':
      showSuccessToast('账单已删除');
      invalidateDashboardCache();
      break;
    case 'budget_set':
    case 'budget_applied':
      showSuccessToast('预算已更新');
      invalidateDashboardCache();
      break;
    case 'backup_created':
      showSuccessToast('数据备份已创建');
      break;
    case 'category_created':
      showSuccessToast(`类目「${d.name}」已创建`);
      break;
    case 'category_updated':
      showSuccessToast('类目已更新');
      break;
    case 'category_deleted':
      showSuccessToast(`类目「${d.name ?? ''}」已删除`);
      break;
    case 'family_created':
      showSuccessToast('家庭已创建');
      if (typeof d.inviteCode === 'string' && d.inviteCode) {
        showInviteCodeDialog(d.inviteCode, typeof d.name === 'string' ? d.name : undefined);
      }
      break;
    case 'family_joined':
      showSuccessToast(`已加入家庭「${d.familyName}」`);
      break;
    case 'family_member_removed':
      showSuccessToast(`已移除成员「${d.nickname ?? ''}」`);
      break;
    default:
      break;
  }
}

/** 处理对话写操作结果：成功 Toast + 缓存失效 */
export function handleActionResults(actionResults?: ActionResult[]) {
  if (!actionResults?.length) return;
  for (const ar of actionResults) {
    if (ar.success) toastForAction(ar);
  }
}

/** 是否存在待用户口头确认的 preview */
export function hasPendingConfirmation(actionResults?: ActionResult[]) {
  return actionResults?.some((ar) => ar.error === 'awaiting_confirmation' && ar.preview);
}
