<script setup lang="ts">
import { ref } from 'vue';

defineProps<{
  displayName: string;
  description: string;
  guideSteps: string[];
  guideDocPath: string;
  keyHint: string | null;
  configured: boolean;
  saving?: boolean;
}>();

const emit = defineEmits<{
  save: [apiKey: string];
  clear: [];
}>();

const apiKey = ref('');
const showGuideDialog = ref(false);

function onSave() {
  emit('save', apiKey.value.trim());
}

function onClear() {
  apiKey.value = '';
  emit('clear');
}

defineExpose({
  resetKeyInput: () => {
    apiKey.value = '';
  },
});
</script>

<template>
  <div class="card mb-4">
    <h3 class="font-bold text-sm mb-3">{{ displayName }} BYOK</h3>
    <p class="text-xs text-gray-400 mb-3">{{ description }}</p>
    <van-field
      v-model="apiKey"
      type="password"
      label="API Key"
      :placeholder="`粘贴 ${displayName} API Key`"
      autocomplete="off"
      :name="`${displayName.toLowerCase()}-api-key-new`"
    />
    <div class="flex gap-2 mt-3">
      <van-button size="small" type="primary" :loading="saving" @click="onSave">保存 Key</van-button>
      <van-button v-if="configured" size="small" plain @click="onClear">清除 Key</van-button>
    </div>
    <van-cell-group inset>
      <van-cell title="📖 接入教程" is-link @click="showGuideDialog = true" />
    </van-cell-group>

    <van-dialog
      v-model:show="showGuideDialog"
      :title="`${displayName} 接入教程`"
      confirm-button-text="知道了"
    >
      <div
        class="px-4 pb-4 text-sm text-gray-600 dark:text-gray-300 space-y-2 max-h-[60vh] overflow-y-auto"
      >
        <p v-for="step in guideSteps" :key="step">{{ step }}</p>
        <p class="text-xs text-gray-400 pt-2">完整文档见项目 {{ guideDocPath }}</p>
      </div>
    </van-dialog>
  </div>
</template>
