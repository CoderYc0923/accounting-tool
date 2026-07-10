<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';

const props = defineProps<{
  title?: string;
  showBack?: boolean;
  backTo?: string;
}>();

const route = useRoute();
const router = useRouter();

function goBack() {
  const target = props.backTo ?? (route.meta.back as string | undefined);
  if (target) router.push(target);
  else router.back();
}
</script>

<template>
  <header class="sticky top-0 z-40 bg-gray-50/90 dark:bg-bg-dark/90 backdrop-blur-sm safe-top">
    <div class="max-w-lg mx-auto flex items-center min-h-12 px-2">
      <button
        v-if="showBack"
        type="button"
        class="header-touch mr-1 text-lg"
        aria-label="返回"
        @click="goBack"
      >
        ←
      </button>
      <h1 class="text-lg font-bold flex-1 px-2 truncate">{{ title }}</h1>
      <div class="header-touch flex items-center justify-end min-w-[44px]">
        <slot name="right" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.header-touch {
  min-width: 44px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
