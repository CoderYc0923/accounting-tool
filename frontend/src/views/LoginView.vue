<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';
import { authApi } from '@/api';
import { useUserStore } from '@/stores/user';
import { prefetchPublicKey } from '@/utils/passwordCrypto';

const router = useRouter();
const userStore = useUserStore();

const activeTab = ref('login');
const username = ref('');
const password = ref('');
const nickname = ref('');
const loading = ref(false);
const agreed = ref(true);

const isLogin = () => activeTab.value === 'login';

onMounted(() => {
  prefetchPublicKey();
});

async function submit() {
  if (!agreed.value) {
    showToast('请先同意隐私协议');
    return;
  }
  if (password.value.length < 6) {
    showToast('密码至少6位');
    return;
  }
  loading.value = true;
  try {
    const api = isLogin()
      ? authApi.login({ username: username.value, password: password.value })
      : authApi.register({ username: username.value, password: password.value, nickname: nickname.value });
    const { data } = await api;
    userStore.setToken(data.token);
    userStore.setProfile(data.user);
    router.push('/');
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } }; message?: string };
    showToast(err.message || err.response?.data?.message || '操作失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex flex-col bg-gradient-to-b from-primary/5 to-white dark:to-bg-dark px-4 pt-16 pb-8">
    <div class="text-center mb-8">
      <div class="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 shadow-lg">💰</div>
      <h1 class="text-2xl font-bold">AI智能记账</h1>
      <p class="text-gray-500 dark:text-gray-400 text-sm mt-2">全自动智能记账 · 零广告 · 轻量化</p>
    </div>

    <div class="card max-w-sm mx-auto w-full !p-0 overflow-hidden">
      <van-tabs v-model:active="activeTab" shrink animated>
        <van-tab title="登录" name="login" />
        <van-tab title="注册" name="register" />
      </van-tabs>

      <form class="p-4 space-y-1" @submit.prevent="submit">
        <van-cell-group inset>
          <van-field
            v-model="username"
            label="账号"
            placeholder="请输入账号"
            required
            clearable
          />
          <van-field
            v-if="!isLogin()"
            v-model="nickname"
            label="昵称"
            placeholder="请输入昵称（可选）"
            clearable
          />
          <van-field
            v-model="password"
            type="password"
            label="密码"
            placeholder="至少6位密码"
            required
            clearable
          />
        </van-cell-group>

        <van-button
          type="primary"
          block
          round
          native-type="submit"
          class="!mt-4"
          :loading="loading"
        >
          {{ isLogin() ? '登录' : '注册' }}
        </van-button>
      </form>

      <div class="px-4 pb-4">
        <van-checkbox v-model="agreed" icon-size="16px">
          <span class="text-xs text-gray-400">我已阅读并同意《隐私协议》和《用户服务条款》</span>
        </van-checkbox>
      </div>
    </div>
  </div>
</template>
