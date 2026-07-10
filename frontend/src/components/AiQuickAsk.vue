<script setup lang="ts">
import { ref } from 'vue';
import { showToast } from 'vant';
import { aiApi } from '@/api';
import { handleActionResults } from '@/composables/useActionResultsFeedback';

const props = withDefaults(
  defineProps<{
    placeholder?: string;
    contextType?: 'general' | 'report' | 'budget';
  }>(),
  { placeholder: '问我任何财务问题…', contextType: 'general' },
);

const question = ref('');
const answer = ref('');
const loading = ref(false);

async function ask() {
  if (!question.value.trim() || loading.value) return;
  loading.value = true;
  answer.value = '';
  try {
    const { data } = await aiApi.quickChat({
      message: question.value.trim(),
      contextType: props.contextType,
    });
    answer.value = data.reply;
    handleActionResults(data.actionResults);
    question.value = '';
  } catch {
    showToast('AI 暂时不可用');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="card">
    <h3 class="font-bold text-sm mb-2">🤖 AI 快捷问答</h3>
    <van-field
      v-model="question"
      :placeholder="placeholder"
      @keyup.enter="ask"
    >
      <template #button>
        <van-button size="small" type="primary" :loading="loading" @click="ask">
          提问
        </van-button>
      </template>
    </van-field>
    <p v-if="answer" class="mt-3 text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap">
      {{ answer }}
    </p>
  </div>
</template>
