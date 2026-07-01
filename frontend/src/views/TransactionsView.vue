<script setup lang="ts">
import { ref, onMounted } from 'vue';
import AppHeader from '@/components/AppHeader.vue';
import { transactionApi } from '@/api';

interface Transaction {
  id: string;
  amount: number;
  type: string;
  note: string;
  transaction_date: string;
  category_name: string;
  category_icon: string;
  category_color: string;
  scope: string;
}

const list = ref<Transaction[]>([]);
const loading = ref(true);
const keyword = ref('');
const filterType = ref('');
const editing = ref<Transaction | null>(null);

onMounted(load);

async function load() {
  loading.value = true;
  try {
    const params: Record<string, string> = {};
    if (keyword.value) params.keyword = keyword.value;
    if (filterType.value) params.type = filterType.value;
    const { data } = await transactionApi.list(params);
    list.value = data;
  } finally {
    loading.value = false;
  }
}

async function remove(id: string) {
  if (!confirm('确定删除此账单？')) return;
  await transactionApi.delete(id);
  await load();
}

function formatDate(d: string) {
  return d.slice(5).replace('-', '/');
}
</script>

<template>
  <div>
    <AppHeader title="账单明细" />
    <div class="page-container !pt-2">
      <div class="flex gap-2 mb-4">
        <input
          v-model="keyword"
          class="input-field flex-1"
          placeholder="搜索备注..."
          @keyup.enter="load"
        />
        <select v-model="filterType" class="input-field w-24" @change="load">
          <option value="">全部</option>
          <option value="expense">支出</option>
          <option value="income">收入</option>
        </select>
      </div>

      <div v-if="loading" class="text-center py-10 text-gray-400">加载中...</div>
      <div v-else-if="list.length === 0" class="text-center py-10 text-gray-400">暂无账单</div>

      <div v-else class="space-y-2">
        <div
          v-for="item in list"
          :key="item.id"
          class="card flex items-center gap-3 !py-3"
        >
          <div
            class="w-10 h-10 rounded-full flex items-center justify-center text-lg"
            :style="{ backgroundColor: item.category_color + '20' }"
          >{{ item.category_icon }}</div>
          <div class="flex-1 min-w-0">
            <div class="flex justify-between items-center">
              <span class="font-medium text-sm truncate">{{ item.note || item.category_name }}</span>
              <span
                class="font-bold text-sm shrink-0 ml-2"
                :class="item.type === 'income' ? 'text-income' : 'text-expense dark:text-gray-100'"
              >
                {{ item.type === 'income' ? '+' : '-' }}¥{{ Number(item.amount).toFixed(2) }}
              </span>
            </div>
            <div class="flex justify-between text-xs text-gray-400 mt-0.5">
              <span>{{ item.category_name }} · {{ formatDate(item.transaction_date) }}</span>
              <span v-if="item.scope === 'family'" class="text-primary">家庭</span>
            </div>
          </div>
          <button class="text-gray-300 hover:text-danger text-sm px-1" @click="remove(item.id)">删</button>
        </div>
      </div>
    </div>
  </div>
</template>
