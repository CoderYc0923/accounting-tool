<script setup lang="ts">
import { confirmState, onCancelDialog, onConfirmDialog } from '@/composables/useAppConfirm';
</script>

<template>
  <van-dialog
    v-model:show="confirmState.show"
    :title="confirmState.title"
    :message="confirmState.message"
    show-cancel-button
    :confirm-button-text="confirmState.confirmButtonText"
    :cancel-button-text="confirmState.cancelButtonText"
    :confirm-button-color="confirmState.confirmButtonColor"
    @confirm="onConfirmDialog"
    @cancel="onCancelDialog"
  />
</template>
