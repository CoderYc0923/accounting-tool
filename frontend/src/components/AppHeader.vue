<script setup lang="ts">
defineProps<{
  title?: string;
  showBack?: boolean;
}>();

defineEmits<{ back: [] }>();
</script>

<template>
  <header class="sticky top-0 z-40 bg-gray-50/90 dark:bg-bg-dark/90 backdrop-blur-sm">
    <div class="max-w-lg mx-auto flex items-center h-12 px-4">
      <button
        v-if="showBack"
        class="mr-3 text-lg"
        @click="$emit('back')"
      >←</button>
      <h1 class="text-lg font-bold flex-1">{{ title }}</h1>
      <slot name="right" />
    </div>
  </header>
</template>
