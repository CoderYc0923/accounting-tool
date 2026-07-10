<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';
import { appConfirm } from '@/composables/useAppConfirm';
import AppHeader from '@/components/AppHeader.vue';
import { useUserStore } from '@/stores/user';
import { authApi, reportApi } from '@/api';

const router = useRouter();
const userStore = useUserStore();

const nickname = ref('');
const monthlyBudget = ref('');
const showLock = ref(false);
const lockPassword = ref('');
const backing = ref(false);

onMounted(async () => {
  await userStore.fetchProfile();
  if (userStore.profile) {
    nickname.value = userStore.profile.nickname;
    monthlyBudget.value = String(userStore.profile.monthly_budget || '');
  }
});

async function saveProfile() {
  await userStore.updateProfile({
    nickname: nickname.value,
    monthly_budget: Number(monthlyBudget.value),
  } as never);
  showToast('保存成功');
}

async function toggleTheme() {
  await userStore.toggleTheme();
}

async function setLock() {
  await authApi.setPrivacyLock({ password: lockPassword.value, enabled: true });
  showLock.value = false;
  showToast('隐私锁已开启');
}

async function backup() {
  backing.value = true;
  try {
    await reportApi.backup();
    showToast('数据备份成功');
  } finally {
    backing.value = false;
  }
}

async function logout() {
  try {
    await appConfirm({ title: '退出登录', message: '确定退出当前账号？' });
    userStore.logout();
    router.push('/login');
  } catch {
    /* cancelled */
  }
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

      <div class="card mb-4">
        <h3 class="font-bold text-sm mb-3">账号设置</h3>
        <van-cell-group inset>
          <van-field v-model="nickname" label="昵称" placeholder="请输入昵称" />
          <van-field v-model="monthlyBudget" type="number" label="月度预算" placeholder="0" />
        </van-cell-group>
        <van-button type="primary" block round class="!mt-4" @click="saveProfile">保存设置</van-button>
      </div>

      <van-cell-group inset class="!mb-4">
        <van-cell title="🏷️ 类目管理" is-link to="/categories" />
        <van-cell title="🎯 预算设置" is-link to="/budget" />
        <van-cell title="👨‍👩‍👧 家庭群组" is-link to="/family" />
        <van-cell title="🤖 AI 模型设置" is-link to="/profile/ai-settings" />
        <van-cell title="🤖 AI消费报告" is-link to="/report" />
      </van-cell-group>

      <van-cell-group inset class="!mb-4">
        <van-cell
          :title="userStore.profile?.theme === 'dark' ? '🌙 深色模式' : '☀️ 浅色模式'"
          is-link
          value="切换"
          @click="toggleTheme"
        />
        <van-cell title="🔒 隐私锁" is-link @click="showLock = true" />
        <van-cell title="💾 数据备份" is-link :value="backing ? '备份中...' : '备份'" @click="backup" />
      </van-cell-group>

      <van-button block plain type="danger" @click="logout">退出登录</van-button>
    </div>

    <van-popup v-model:show="showLock" position="bottom" round class="safe-bottom">
      <div class="p-4">
        <h3 class="font-bold mb-4">设置隐私锁</h3>
        <van-field v-model="lockPassword" type="password" label="密码" placeholder="设置锁定密码" />
        <div class="flex gap-2 mt-4">
          <van-button block @click="showLock = false">取消</van-button>
          <van-button block type="primary" @click="setLock">确认</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>
