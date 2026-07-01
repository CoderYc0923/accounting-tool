<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '@/components/AppHeader.vue';
import { useUserStore } from '@/stores/user';
import { authApi, reportApi } from '@/api';

const router = useRouter();
const userStore = useUserStore();

const nickname = ref('');
const monthlyBudget = ref(0);
const showLock = ref(false);
const lockPassword = ref('');
const backing = ref(false);

onMounted(async () => {
  await userStore.fetchProfile();
  if (userStore.profile) {
    nickname.value = userStore.profile.nickname;
    monthlyBudget.value = userStore.profile.monthly_budget;
  }
});

async function saveProfile() {
  await userStore.updateProfile({
    nickname: nickname.value,
    monthly_budget: monthlyBudget.value,
  } as never);
  alert('保存成功');
}

async function toggleTheme() {
  await userStore.toggleTheme();
}

async function setLock() {
  await authApi.setPrivacyLock({ password: lockPassword.value, enabled: true });
  showLock.value = false;
  alert('隐私锁已开启');
}

async function backup() {
  backing.value = true;
  try {
    await reportApi.backup();
    alert('数据备份成功');
  } finally {
    backing.value = false;
  }
}

function logout() {
  userStore.logout();
  router.push('/login');
}
</script>

<template>
  <div>
    <AppHeader title="个人中心" />
    <div class="page-container !pt-2">
      <div class="card mb-4 flex items-center gap-4">
        <div class="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center text-2xl">👤</div>
        <div class="flex-1">
          <p class="font-bold">{{ userStore.profile?.nickname || '用户' }}</p>
          <p class="text-sm text-gray-400">{{ userStore.profile?.username }}</p>
        </div>
      </div>

      <div class="card mb-4 space-y-4">
        <h3 class="font-bold text-sm">账号设置</h3>
        <div>
          <label class="text-xs text-gray-500 mb-1 block">昵称</label>
          <input v-model="nickname" class="input-field" />
        </div>
        <div>
          <label class="text-xs text-gray-500 mb-1 block">月度预算</label>
          <input v-model.number="monthlyBudget" type="number" class="input-field" />
        </div>
        <button class="btn-primary w-full" @click="saveProfile">保存设置</button>
      </div>

      <div class="card mb-4 divide-y divide-gray-100 dark:divide-gray-800">
        <router-link to="/categories" class="flex items-center justify-between py-3">
          <span class="text-sm">🏷️ 类目管理</span>
          <span class="text-gray-300">→</span>
        </router-link>
        <router-link to="/budget" class="flex items-center justify-between py-3">
          <span class="text-sm">🎯 预算设置</span>
          <span class="text-gray-300">→</span>
        </router-link>
        <router-link to="/family" class="flex items-center justify-between py-3">
          <span class="text-sm">👨‍👩‍👧 家庭群组</span>
          <span class="text-gray-300">→</span>
        </router-link>
        <router-link to="/report" class="flex items-center justify-between py-3">
          <span class="text-sm">🤖 AI消费报告</span>
          <span class="text-gray-300">→</span>
        </router-link>
      </div>

      <div class="card mb-4 divide-y divide-gray-100 dark:divide-gray-800">
        <button class="flex items-center justify-between py-3 w-full" @click="toggleTheme">
          <span class="text-sm">{{ userStore.profile?.theme === 'dark' ? '🌙 深色模式' : '☀️ 浅色模式' }}</span>
          <span class="text-primary text-sm">切换</span>
        </button>
        <button class="flex items-center justify-between py-3 w-full" @click="showLock = true">
          <span class="text-sm">🔒 隐私锁</span>
          <span class="text-gray-300">→</span>
        </button>
        <button class="flex items-center justify-between py-3 w-full" :disabled="backing" @click="backup">
          <span class="text-sm">💾 数据备份</span>
          <span class="text-primary text-sm">{{ backing ? '备份中...' : '备份' }}</span>
        </button>
      </div>

      <div class="card mb-4">
        <h3 class="font-bold text-sm mb-2">AI 模型设置</h3>
        <p class="text-xs text-gray-400 mb-2">当前主力模型：智谱 GLM-4-Flash</p>
        <div class="text-xs text-gray-400 space-y-1">
          <p>· 兜底模型：豆包 Lite</p>
          <p>· 辅助模型：Agnes-2.0-Flash</p>
          <p class="text-primary mt-2">在 backend/.env 配置 API Key 启用云端 AI</p>
        </div>
      </div>

      <button class="btn-outline w-full text-danger" @click="logout">退出登录</button>
    </div>

    <div v-if="showLock" class="fixed inset-0 bg-black/40 z-50 flex items-end" @click.self="showLock = false">
      <div class="bg-white dark:bg-gray-900 w-full max-w-lg mx-auto rounded-t-2xl p-6 safe-bottom">
        <h3 class="font-bold mb-4">设置隐私锁</h3>
        <input v-model="lockPassword" type="password" class="input-field mb-4" placeholder="设置锁定密码" />
        <div class="flex gap-2">
          <button class="btn-outline flex-1" @click="showLock = false">取消</button>
          <button class="btn-primary flex-1" @click="setLock">确认</button>
        </div>
      </div>
    </div>
  </div>
</template>
