<script setup lang="ts">
defineProps<{
  value: number;
  max: number;
  label?: string;
  color?: string;
}>();

const pct = (value: number, max: number) => (max > 0 ? Math.min((value / max) * 100, 100) : 0);
</script>

<template>
  <div>
    <div v-if="label" class="flex justify-between text-sm mb-1.5">
      <span class="text-gray-500 dark:text-gray-400">{{ label }}</span>
      <span class="font-medium">¥{{ value.toFixed(0) }} / ¥{{ max.toFixed(0) }}</span>
    </div>
    <div class="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
      <div
        class="h-full rounded-full transition-all duration-500"
        :class="pct(value, max) > 90 ? 'bg-danger' : pct(value, max) > 70 ? 'bg-warning' : (color || 'bg-primary')"
        :style="{ width: `${pct(value, max)}%` }"
      />
    </div>
  </div>
</template>
