<script setup lang="ts">

import { computed } from 'vue';

import { useRoute, useRouter, RouterView } from 'vue-router';



const route = useRoute();

const router = useRouter();



const tabs = [

  { path: '/', label: '首页', icon: '🏠' },

  { path: '/transactions', label: '账单', icon: '📋' },

  { path: '/add', label: '记账', icon: '➕', highlight: true },

  { path: '/ai', label: 'AI', icon: '🤖' },

  { path: '/profile', label: '我的', icon: '👤' },

];



const activeTab = computed({

  get: () => {

    const metaTab = route.meta.tab as string | undefined;

    if (metaTab) return metaTab;



    const p = route.path;

    if (p === '/' || p === '') return '/';

    if (p.startsWith('/transactions')) return '/transactions';

    if (p.startsWith('/add')) return '/add';

    if (p.startsWith('/ai')) return '/ai';

    if (p.startsWith('/profile')) return '/profile';

    return p;

  },

  set: (path: string) => {

    if (path !== activeTab.value) router.push(path);

  },

});

</script>



<template>

  <div class="min-h-screen bg-gray-50 dark:bg-bg-dark">

    <RouterView />

    <van-tabbar v-model="activeTab" safe-area-inset-bottom class="max-w-lg mx-auto left-0 right-0">

      <van-tabbar-item

        v-for="tab in tabs"

        :key="tab.path"

        :name="tab.path"

      >

        <template #icon>

          <span v-if="tab.highlight" class="add-tab-icon">➕</span>

          <span v-else class="text-xl">{{ tab.icon }}</span>

        </template>

        {{ tab.highlight ? '' : tab.label }}

      </van-tabbar-item>

    </van-tabbar>

  </div>

</template>



<style scoped>

:deep(.van-tabbar) {

  max-width: 32rem;

  margin-left: auto;

  margin-right: auto;

}



.add-tab-icon {

  display: flex;

  align-items: center;

  justify-content: center;

  width: 48px;

  height: 48px;

  margin-top: -20px;

  background: var(--van-primary-color);

  color: #fff;

  border-radius: 9999px;

  font-size: 1.25rem;

  box-shadow: 0 4px 12px rgba(54, 179, 126, 0.4);

}

</style>

