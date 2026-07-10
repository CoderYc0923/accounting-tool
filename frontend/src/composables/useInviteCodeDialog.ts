import { reactive } from 'vue';

export const inviteCodeDialogState = reactive({
  show: false,
  inviteCode: '',
  familyName: '',
});

export function showInviteCodeDialog(inviteCode: string, familyName?: string) {
  inviteCodeDialogState.inviteCode = inviteCode;
  inviteCodeDialogState.familyName = familyName?.trim() ?? '';
  inviteCodeDialogState.show = true;
}

export function closeInviteCodeDialog() {
  inviteCodeDialogState.show = false;
}

export async function copyInviteCodeFromDialog() {
  if (!inviteCodeDialogState.inviteCode) return;
  await navigator.clipboard.writeText(inviteCodeDialogState.inviteCode);
}
