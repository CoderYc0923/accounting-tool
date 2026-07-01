<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router';

const route = useRoute();

const tabs = [
  { path: '/', label: '首页', icon: '🏠' },
  { path: '/transactions', label: '账单', icon: '📋' },
  { path: '/add', label: '记账', icon: '➕', highlight: true },
  { path: '/charts', label: '报表', icon: '📊' },
  { path: '/profile', label: '我的', icon: '👤' },
];

function isActive(path: string) {
  if (path === '/') return route.path === '/';
  return route.path.startsWith(path);
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-bg-dark">
    <RouterView />
    <nav class="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 safe-bottom z-50">
      <div class="max-w-lg mx-auto flex items-center justify-around py-2">
        <router-link
          v-for="tab in tabs"
          :key="tab.path"
          :to="tab.path"
          class="flex flex-col items-center py-1 px-3 min-w-[56px]"
          :class="isActive(tab.path) ? 'text-primary' : 'text-gray-400'"
        >
          <span
            v-if="tab.highlight"
            class="w-12 h-12 -mt-5 bg-primary text-white rounded-full flex items-center justify-center text-xl shadow-lg"
          >➕</span>
          <template v-else>
            <span class="text-xl">{{ tab.icon }}</span>
            <span class="text-xs mt-0.5">{{ tab.label }}</span>
          </template>
        </router-link>
      </div>
    </nav>
  </div>
</template>
