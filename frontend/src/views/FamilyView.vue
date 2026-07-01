<script setup lang="ts">
import { ref, onMounted } from 'vue';
import AppHeader from '@/components/AppHeader.vue';
import { familyApi } from '@/api';

interface Family {
  id: string;
  name: string;
  invite_code: string;
  role: string;
  monthly_budget: number;
}

interface Member {
  user_id: string;
  nickname: string;
  username: string;
  role: string;
}

interface Stats {
  memberStats: { nickname: string; user_id: string; personal_expense: number; family_expense: number }[];
  familyTotalExpense: number;
  month: string;
}

const families = ref<Family[]>([]);
const selectedFamily = ref<Family | null>(null);
const members = ref<Member[]>([]);
const stats = ref<Stats | null>(null);
const showCreate = ref(false);
const showJoin = ref(false);
const familyName = ref('');
const inviteCode = ref('');

onMounted(load);

async function load() {
  const { data } = await familyApi.my();
  families.value = data;
  if (data.length > 0 && !selectedFamily.value) {
    selectFamily(data[0]);
  }
}

async function selectFamily(f: Family) {
  selectedFamily.value = f;
  const [memberRes, statsRes] = await Promise.all([
    familyApi.members(f.id),
    familyApi.stats(f.id),
  ]);
  members.value = memberRes.data;
  stats.value = statsRes.data;
}

async function createFamily() {
  const { data } = await familyApi.create({ name: familyName.value });
  showCreate.value = false;
  familyName.value = '';
  await load();
  alert(`创建成功！邀请码：${data.inviteCode}`);
}

async function joinFamily() {
  await familyApi.join(inviteCode.value);
  showJoin.value = false;
  inviteCode.value = '';
  await load();
}

async function removeMember(userId: string) {
  if (!selectedFamily.value || !confirm('确定移除该成员？')) return;
  await familyApi.removeMember(selectedFamily.value.id, userId);
  await selectFamily(selectedFamily.value);
}

function copyInvite(code: string) {
  navigator.clipboard.writeText(code);
  alert('邀请码已复制');
}
</script>

<template>
  <div>
    <AppHeader title="家庭群组" />
    <div class="page-container !pt-2">
      <div class="flex gap-2 mb-4">
        <button class="btn-primary flex-1 text-sm" @click="showCreate = true">创建家庭</button>
        <button class="btn-outline flex-1 text-sm" @click="showJoin = true">加入家庭</button>
      </div>

      <div v-if="families.length > 0" class="flex gap-2 mb-4 overflow-x-auto">
        <button
          v-for="f in families"
          :key="f.id"
          class="px-4 py-2 rounded-card text-sm whitespace-nowrap"
          :class="selectedFamily?.id === f.id ? 'bg-primary text-white' : 'card !p-2'"
          @click="selectFamily(f)"
        >{{ f.name }}</button>
      </div>

      <div v-if="!families.length" class="text-center py-16 text-gray-400">
        <p class="text-4xl mb-3">👨‍👩‍👧</p>
        <p class="text-sm">创建或加入家庭，开始多人协同记账</p>
      </div>

      <template v-if="selectedFamily">
        <div class="card mb-4">
          <div class="flex justify-between items-center">
            <div>
              <h3 class="font-bold">{{ selectedFamily.name }}</h3>
              <p class="text-xs text-gray-400 mt-1">邀请码：{{ selectedFamily.invite_code }}</p>
            </div>
            <button class="text-primary text-sm" @click="copyInvite(selectedFamily.invite_code)">复制</button>
          </div>
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">成员 ({{ members.length }}/10)</h3>
          <div class="space-y-3">
            <div v-for="m in members" :key="m.user_id" class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <div class="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-sm">👤</div>
                <div>
                  <p class="text-sm font-medium">{{ m.nickname || m.username }}</p>
                  <p class="text-xs text-gray-400">{{ m.role === 'admin' ? '管理员' : '成员' }}</p>
                </div>
              </div>
              <button
                v-if="selectedFamily.role === 'admin' && m.role !== 'admin'"
                class="text-danger text-xs"
                @click="removeMember(m.user_id)"
              >移除</button>
            </div>
          </div>
        </div>

        <div v-if="stats" class="card">
          <h3 class="font-bold text-sm mb-3">本月家庭消费</h3>
          <p class="text-2xl font-bold text-primary mb-4">¥{{ stats.familyTotalExpense.toFixed(2) }}</p>
          <div class="space-y-3">
            <div v-for="m in stats.memberStats" :key="m.user_id" class="text-sm">
              <div class="flex justify-between mb-1">
                <span>{{ m.nickname }}</span>
                <span>个人 ¥{{ Number(m.personal_expense).toFixed(0) }} · 公共 ¥{{ Number(m.family_expense).toFixed(0) }}</span>
              </div>
              <div class="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full">
                <div
                  class="h-full bg-primary rounded-full"
                  :style="{ width: `${Math.min(Number(m.personal_expense) / (stats.familyTotalExpense || 1) * 100, 100)}%` }"
                />
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <div v-if="showCreate" class="fixed inset-0 bg-black/40 z-50 flex items-end" @click.self="showCreate = false">
      <div class="bg-white dark:bg-gray-900 w-full max-w-lg mx-auto rounded-t-2xl p-6 safe-bottom">
        <h3 class="font-bold mb-4">创建家庭群组</h3>
        <input v-model="familyName" class="input-field mb-4" placeholder="家庭名称" />
        <div class="flex gap-2">
          <button class="btn-outline flex-1" @click="showCreate = false">取消</button>
          <button class="btn-primary flex-1" @click="createFamily">创建</button>
        </div>
      </div>
    </div>

    <div v-if="showJoin" class="fixed inset-0 bg-black/40 z-50 flex items-end" @click.self="showJoin = false">
      <div class="bg-white dark:bg-gray-900 w-full max-w-lg mx-auto rounded-t-2xl p-6 safe-bottom">
        <h3 class="font-bold mb-4">加入家庭群组</h3>
        <input v-model="inviteCode" class="input-field mb-4" placeholder="输入邀请码" />
        <div class="flex gap-2">
          <button class="btn-outline flex-1" @click="showJoin = false">取消</button>
          <button class="btn-primary flex-1" @click="joinFamily">加入</button>
        </div>
      </div>
    </div>
  </div>
</template>
