<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  value: number;
  max: number;
  label?: string;
  color?: string;
}>();

const percentage = computed(() =>
  props.max > 0 ? Math.min((props.value / props.max) * 100, 100) : 0,
);

const barColor = computed(() => {
  if (props.color) return props.color;
  if (percentage.value > 90) return '#F53F3F';
  if (percentage.value > 70) return '#FF8C38';
  return '#36B37E';
});
</script>

<template>
  <div>
    <div v-if="label" class="flex justify-between text-sm mb-1.5">
      <span class="text-gray-500 dark:text-gray-400">{{ label }}</span>
      <span class="font-medium">¥{{ value.toFixed(0) }} / ¥{{ max.toFixed(0) }}</span>
    </div>
    <van-progress
      :percentage="percentage"
      :color="barColor"
      :show-pivot="false"
      stroke-width="8"
    />
  </div>
</template>
