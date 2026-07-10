<script setup lang="ts">
import { showToast } from '@/composables/useVantFeedback';
import {
  closeInviteCodeDialog,
  copyInviteCodeFromDialog,
  inviteCodeDialogState,
} from '@/composables/useInviteCodeDialog';

async function onCopy() {
  try {
    await copyInviteCodeFromDialog();
    showToast('邀请码已复制');
  } catch {
    showToast('复制失败，请手动选择复制');
  }
}
</script>

<template>
  <van-dialog
    v-model:show="inviteCodeDialogState.show"
    title="家庭创建成功"
    :show-cancel-button="false"
    confirm-button-text="完成"
    confirm-button-color="#36B37E"
    @confirm="closeInviteCodeDialog"
  >
    <div class="px-4 pb-2 text-center">
      <p v-if="inviteCodeDialogState.familyName" class="text-sm text-gray-500 dark:text-gray-400 mb-2">
        {{ inviteCodeDialogState.familyName }}
      </p>
      <p class="text-xs text-gray-500 dark:text-gray-400 mb-3">邀请成员加入家庭，请分享以下邀请码：</p>
      <p class="text-2xl font-bold tracking-widest text-primary mb-4">
        {{ inviteCodeDialogState.inviteCode }}
      </p>
      <van-button type="primary" block plain @click="onCopy">复制邀请码</van-button>
    </div>
  </van-dialog>
</template>
