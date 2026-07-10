<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  level: 'normal' | 'warning' | 'danger';
  message: string;
}>();

const meta = computed(() => {
  const map = {
    normal: { type: 'success' as const, icon: '✅', label: '正常' },
    warning: { type: 'warning' as const, icon: '⚠️', label: '预警' },
    danger: { type: 'danger' as const, icon: '🚨', label: '高危' },
  };
  return map[props.level];
});
</script>

<template>
  <div class="card flex items-start gap-3">
    <span class="text-xl">{{ meta.icon }}</span>
    <div class="flex-1">
      <van-tag :type="meta.type" size="medium">{{ meta.label }}</van-tag>
      <div class="text-sm mt-2 text-gray-600 dark:text-gray-300">{{ message }}</div>
    </div>
  </div>
</template>
