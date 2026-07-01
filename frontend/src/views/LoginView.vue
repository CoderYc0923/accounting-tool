<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { authApi } from '@/api';
import { useUserStore } from '@/stores/user';
import { prefetchPublicKey } from '@/utils/passwordCrypto';

const router = useRouter();
const userStore = useUserStore();

const isLogin = ref(true);
const username = ref('');
const password = ref('');
const nickname = ref('');
const loading = ref(false);
const error = ref('');
const agreed = ref(true);

onMounted(() => {
  prefetchPublicKey();
});

async function submit() {
  if (!agreed.value) {
    error.value = '请先同意隐私协议';
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const api = isLogin.value
      ? authApi.login({ username: username.value, password: password.value })
      : authApi.register({ username: username.value, password: password.value, nickname: nickname.value });
    const { data } = await api;
    userStore.setToken(data.token);
    await userStore.fetchProfile();
    router.push('/');
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } }; message?: string };
    error.value =
      err.message ||
      err.response?.data?.message ||
      '操作失败';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex flex-col bg-gradient-to-b from-primary/5 to-white dark:to-bg-dark px-6 pt-16 pb-8">
    <div class="text-center mb-10">
      <div class="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 shadow-lg">💰</div>
      <h1 class="text-2xl font-bold">AI智能记账</h1>
      <p class="text-gray-500 dark:text-gray-400 text-sm mt-2">全自动智能记账 · 零广告 · 轻量化</p>
    </div>

    <div class="card max-w-sm mx-auto w-full">
      <div class="flex mb-6 bg-gray-100 dark:bg-gray-800 rounded-btn p-1">
        <button
          class="flex-1 py-2 rounded-btn text-sm font-medium transition-colors"
          :class="isLogin ? 'bg-white dark:bg-gray-700 shadow-sm' : ''"
          @click="isLogin = true"
        >登录</button>
        <button
          class="flex-1 py-2 rounded-btn text-sm font-medium transition-colors"
          :class="!isLogin ? 'bg-white dark:bg-gray-700 shadow-sm' : ''"
          @click="isLogin = false"
        >注册</button>
      </div>

      <form @submit.prevent="submit" class="space-y-4">
        <div>
          <label class="text-sm text-gray-500 mb-1 block">账号</label>
          <input v-model="username" class="input-field" placeholder="请输入账号" required />
        </div>
        <div v-if="!isLogin">
          <label class="text-sm text-gray-500 mb-1 block">昵称</label>
          <input v-model="nickname" class="input-field" placeholder="请输入昵称（可选）" />
        </div>
        <div>
          <label class="text-sm text-gray-500 mb-1 block">密码</label>
          <input v-model="password" type="password" class="input-field" placeholder="至少6位密码" required minlength="6" />
        </div>

        <p v-if="error" class="text-danger text-sm">{{ error }}</p>

        <button type="submit" class="btn-primary w-full" :disabled="loading">
          {{ loading ? '处理中...' : isLogin ? '登录' : '注册' }}
        </button>
      </form>

      <label class="flex items-center gap-2 mt-4 text-xs text-gray-400">
        <input v-model="agreed" type="checkbox" class="rounded" />
        我已阅读并同意《隐私协议》和《用户服务条款》
      </label>
    </div>
  </div>
</template>
