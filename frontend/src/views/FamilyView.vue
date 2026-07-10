<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { vantConfirm, showToast } from '@/composables/useVantFeedback';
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
const showRename = ref(false);
const familyName = ref('');
const renameName = ref('');
const inviteCode = ref('');

onMounted(load);

async function load() {
  const { data } = await familyApi.my();
  families.value = data;
  if (selectedFamily.value) {
    const updated = data.find((f) => f.id === selectedFamily.value!.id);
    if (updated) {
      selectedFamily.value = updated;
    } else if (data.length > 0) {
      await selectFamily(data[0]);
    } else {
      selectedFamily.value = null;
    }
  } else if (data.length > 0) {
    await selectFamily(data[0]);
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
  if (!familyName.value.trim()) {
    showToast('请输入家庭名称');
    return;
  }
  const { data } = await familyApi.create({ name: familyName.value });
  showCreate.value = false;
  familyName.value = '';
  await load();
  showToast(`创建成功！邀请码：${data.inviteCode}`);
}

async function joinFamily() {
  if (!inviteCode.value.trim()) {
    showToast('请输入邀请码');
    return;
  }
  await familyApi.join(inviteCode.value);
  showJoin.value = false;
  inviteCode.value = '';
  showToast('加入成功');
  await load();
}

async function removeMember(userId: string) {
  if (!selectedFamily.value) return;
  try {
    await vantConfirm({ title: '确认移除', message: '确定移除该成员？' });
    await familyApi.removeMember(selectedFamily.value.id, userId);
    showToast('已移除');
    await selectFamily(selectedFamily.value);
  } catch {
    /* cancelled */
  }
}

async function copyInvite(code: string) {
  await navigator.clipboard.writeText(code);
  showToast('邀请码已复制');
}

function openRename() {
  if (!selectedFamily.value || selectedFamily.value.role !== 'admin') return;
  renameName.value = selectedFamily.value.name;
  showRename.value = true;
}

async function saveRename() {
  if (!selectedFamily.value) return;
  const name = renameName.value.trim();
  if (!name) {
    showToast('请输入家庭名称');
    return;
  }
  const { data } = await familyApi.update(selectedFamily.value.id, { name });
  showRename.value = false;
  selectedFamily.value = { ...selectedFamily.value, name: data.name };
  const idx = families.value.findIndex((f) => f.id === data.id);
  if (idx >= 0) families.value[idx] = { ...families.value[idx], name: data.name };
  showToast('名称已更新');
}
</script>

<template>
  <div>
    <AppHeader title="家庭群组" show-back />
    <div class="page-container !pt-2">
      <div class="flex gap-2 mb-4">
        <van-button type="primary" block @click="showCreate = true">创建家庭</van-button>
        <van-button plain block @click="showJoin = true">加入家庭</van-button>
      </div>

      <div v-if="families.length > 0" class="flex gap-2 mb-4 overflow-x-auto">
        <van-button
          v-for="f in families"
          :key="f.id"
          size="small"
          :type="selectedFamily?.id === f.id ? 'primary' : 'default'"
          @click="selectFamily(f)"
        >{{ f.name }}</van-button>
      </div>

      <van-empty v-if="!families.length" description="创建或加入家庭，开始多人协同记账">
        <template #image>
          <span class="text-4xl">👨‍👩‍👧</span>
        </template>
      </van-empty>

      <template v-if="selectedFamily">
        <div class="card mb-4">
          <van-cell :title="selectedFamily.name" :label="`邀请码：${selectedFamily.invite_code}`">
            <template #value>
              <div class="flex gap-1 justify-end">
                <van-button
                  v-if="selectedFamily.role === 'admin'"
                  size="mini"
                  plain
                  @click="openRename"
                >编辑</van-button>
                <van-button size="mini" type="primary" plain @click="copyInvite(selectedFamily!.invite_code)">
                  复制
                </van-button>
              </div>
            </template>
          </van-cell>
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">成员 ({{ members.length }}/10)</h3>
          <van-cell-group :border="false">
            <van-cell v-for="m in members" :key="m.user_id">
              <template #icon>
                <div class="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-sm mr-2">👤</div>
              </template>
              <template #title>{{ m.nickname || m.username }}</template>
              <template #label>{{ m.role === 'admin' ? '管理员' : '成员' }}</template>
              <template #value>
                <van-button
                  v-if="selectedFamily.role === 'admin' && m.role !== 'admin'"
                  size="mini"
                  type="danger"
                  plain
                  @click="removeMember(m.user_id)"
                >移除</van-button>
              </template>
            </van-cell>
          </van-cell-group>
        </div>

        <div v-if="stats" class="card">
          <h3 class="font-bold text-sm mb-3">本月家庭消费</h3>
          <p class="text-2xl font-bold text-primary mb-4">¥{{ stats.familyTotalExpense.toFixed(2) }}</p>
          <div class="space-y-3">
            <div v-for="m in stats.memberStats" :key="m.user_id">
              <div class="flex justify-between text-sm mb-1">
                <span>{{ m.nickname }}</span>
                <span>个人 ¥{{ Number(m.personal_expense).toFixed(0) }} · 公共 ¥{{ Number(m.family_expense).toFixed(0) }}</span>
              </div>
              <van-progress
                :percentage="Math.min(Number(m.personal_expense) / (stats.familyTotalExpense || 1) * 100, 100)"
                color="#36B37E"
                :show-pivot="false"
                stroke-width="6"
              />
            </div>
          </div>
        </div>
      </template>
    </div>

    <van-popup v-model:show="showCreate" position="bottom" round :style="{ padding: '16px' }">
      <h3 class="font-bold mb-4">创建家庭群组</h3>
      <van-field v-model="familyName" label="名称" placeholder="家庭名称" />
      <div class="flex gap-2 mt-4">
        <van-button block @click="showCreate = false">取消</van-button>
        <van-button block type="primary" @click="createFamily">创建</van-button>
      </div>
    </van-popup>

    <van-popup v-model:show="showJoin" position="bottom" round :style="{ padding: '16px' }">
      <h3 class="font-bold mb-4">加入家庭群组</h3>
      <van-field v-model="inviteCode" label="邀请码" placeholder="输入邀请码" />
      <div class="flex gap-2 mt-4">
        <van-button block @click="showJoin = false">取消</van-button>
        <van-button block type="primary" @click="joinFamily">加入</van-button>
      </div>
    </van-popup>

    <van-dialog v-model:show="showRename" title="编辑家庭名称" show-cancel-button @confirm="saveRename">
      <van-field v-model="renameName" label="名称" placeholder="家庭名称" class="px-4" />
    </van-dialog>
  </div>
</template>
