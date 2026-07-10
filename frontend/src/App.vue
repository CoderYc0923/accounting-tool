<script setup lang="ts">

import { computed } from 'vue';

import { RouterView } from 'vue-router';

import { useThemeStore } from '@/stores/user';

import AppConfirmDialog from '@/components/AppConfirmDialog.vue';
import InviteCodeDialog from '@/components/InviteCodeDialog.vue';



const themeStore = useThemeStore();

const theme = computed(() => (themeStore.isDark ? 'dark' : 'light'));

</script>



<template>

  <van-config-provider :theme="theme">

    <RouterView />

    <AppConfirmDialog />
    <InviteCodeDialog />

  </van-config-provider>

</template>

