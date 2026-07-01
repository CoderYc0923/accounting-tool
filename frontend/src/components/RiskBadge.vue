<script setup lang="ts">
defineProps<{
  level: 'normal' | 'warning' | 'danger';
  message: string;
}>();

const levelMap = {
  normal: { class: 'risk-normal', icon: '✅', label: '正常' },
  warning: { class: 'risk-warning', icon: '⚠️', label: '预警' },
  danger: { class: 'risk-danger', icon: '🚨', label: '高危' },
};
</script>

<template>
  <div class="card flex items-start gap-3" :class="levelMap[level].class">
    <span class="text-xl">{{ levelMap[level].icon }}</span>
    <div>
      <div class="font-medium text-sm">{{ levelMap[level].label }}</div>
      <div class="text-sm mt-0.5 opacity-90">{{ message }}</div>
    </div>
  </div>
</template>
