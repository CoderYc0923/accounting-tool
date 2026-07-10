<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { showToast, showSuccessToast } from 'vant';
import AppHeader from '@/components/AppHeader.vue';
import ByokProviderCard from '@/components/ByokProviderCard.vue';
import { aiApi, type AiCredentialsStatus } from '@/api';
import {
  BYOK_PROVIDER_UI,
  resolveModelDisplayName,
  byokStatusTag,
  type ByokProviderId,
} from '@/config/byokProviders';

const primaryModel = ref('glm-4-flash');
const providers = ref<AiCredentialsStatus['providers']>({});
const savingProvider = ref<ByokProviderId | null>(null);
const cardRefs = ref<Record<string, InstanceType<typeof ByokProviderCard> | null>>({});

onMounted(loadStatus);

async function loadStatus() {
  try {
    const { data } = await aiApi.credentialsStatus();
    primaryModel.value = data.primaryModel;
    providers.value = data.providers;
  } catch {
    /* optional */
  }
}

function providerStatus(id: ByokProviderId) {
  return (
    providers.value[id] ?? {
      configured: false,
      keyHint: null,
      updatedAt: null,
      guideUrl: '',
      guideSteps: [],
    }
  );
}

async function saveKey(id: ByokProviderId, apiKey: string) {
  if (!apiKey) {
    showToast('请输入 API Key');
    return;
  }
  savingProvider.value = id;
  try {
    if (id === 'deepseek') {
      const { data } = await aiApi.saveDeepseekKey(apiKey);
      providers.value = {
        ...providers.value,
        deepseek: {
          ...providerStatus('deepseek'),
          configured: true,
          keyHint: data.keyHint,
        },
      };
      primaryModel.value = 'deepseek-chat';
      cardRefs.value[id]?.resetKeyInput();
      showSuccessToast('DeepSeek Key 已保存');
    }
  } finally {
    savingProvider.value = null;
  }
}

async function clearKey(id: ByokProviderId) {
  if (id === 'deepseek') {
    await aiApi.clearDeepseekKey();
    providers.value = {
      ...providers.value,
      deepseek: {
        ...providerStatus('deepseek'),
        configured: false,
        keyHint: null,
      },
    };
    primaryModel.value = 'glm-4-flash';
    cardRefs.value[id]?.resetKeyInput();
    showToast('已清除 Key');
  }
}
</script>

<template>
  <div>
    <AppHeader title="AI 模型设置" show-back />
    <div class="page-container !pt-2">
      <div class="card mb-4">
        <h3 class="font-bold text-sm mb-2">当前模型</h3>
        <p class="text-sm text-gray-600 dark:text-gray-300">{{ resolveModelDisplayName(primaryModel) }}</p>
        <van-tag
          :type="providers.deepseek?.keyHint ? 'success' : 'default'"
          class="!mt-2"
        >{{ byokStatusTag(primaryModel, providers) }}</van-tag>
      </div>

      <ByokProviderCard
        v-for="p in BYOK_PROVIDER_UI"
        :key="p.id"
        :ref="(el) => { cardRefs[p.id] = el as InstanceType<typeof ByokProviderCard> | null }"
        :display-name="p.displayName"
        :description="p.description"
        :guide-steps="providerStatus(p.id).guideSteps"
        :guide-doc-path="providerStatus(p.id).guideUrl"
        :key-hint="providerStatus(p.id).keyHint"
        :configured="providerStatus(p.id).configured"
        :saving="savingProvider === p.id"
        @save="(key) => saveKey(p.id, key)"
        @clear="clearKey(p.id)"
      />
    </div>
  </div>
</template>
