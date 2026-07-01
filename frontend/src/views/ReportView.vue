<script setup lang="ts">
import { ref, onMounted } from 'vue';
import AppHeader from '@/components/AppHeader.vue';
import { reportApi } from '@/api';

interface Report {
  period: string;
  totalExpense: number;
  totalIncome: number;
  savingsRate: string;
  topCategories: { name: string; icon: string; total: number; percentage: string }[];
  unreasonable: { type: string; description: string; amount: number }[];
  suggestions: string[];
}

const period = ref('month');
const report = ref<Report | null>(null);
const loading = ref(false);

onMounted(() => load());

async function load() {
  loading.value = true;
  try {
    const { data } = await reportApi.aiReport(period.value);
    report.value = data;
  } finally {
    loading.value = false;
  }
}

const periodLabels: Record<string, string> = {
  day: '今日', week: '本周', month: '本月', quarter: '本季', year: '本年',
};
</script>

<template>
  <div>
    <AppHeader title="AI消费报告" />
    <div class="page-container !pt-2">
      <div class="flex gap-2 mb-4 overflow-x-auto">
        <button
          v-for="p in ['day', 'week', 'month', 'quarter', 'year']"
          :key="p"
          class="px-3 py-1.5 rounded-full text-sm whitespace-nowrap"
          :class="period === p ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800'"
          @click="period = p; load()"
        >{{ periodLabels[p] }}</button>
      </div>

      <div v-if="loading" class="text-center py-20 text-gray-400">AI 分析中...</div>

      <template v-else-if="report">
        <div class="card mb-4 bg-gradient-to-br from-primary/10 to-transparent">
          <h3 class="font-bold mb-3">📊 {{ periodLabels[report.period] || '消费' }}概览</h3>
          <div class="grid grid-cols-3 gap-3 text-center">
            <div>
              <p class="text-xs text-gray-500">支出</p>
              <p class="font-bold text-expense dark:text-red-400">¥{{ report.totalExpense.toFixed(0) }}</p>
            </div>
            <div>
              <p class="text-xs text-gray-500">收入</p>
              <p class="font-bold text-income">¥{{ report.totalIncome.toFixed(0) }}</p>
            </div>
            <div>
              <p class="text-xs text-gray-500">储蓄率</p>
              <p class="font-bold text-primary">{{ report.savingsRate }}%</p>
            </div>
          </div>
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">🏆 高支出类目 TOP5</h3>
          <div v-if="report.topCategories.length === 0" class="text-gray-400 text-sm text-center py-4">暂无数据</div>
          <div v-else class="space-y-3">
            <div v-for="(cat, i) in report.topCategories" :key="cat.name" class="flex items-center gap-3">
              <span class="text-gray-400 w-5 text-sm">{{ i + 1 }}</span>
              <span class="text-xl">{{ cat.icon }}</span>
              <div class="flex-1">
                <div class="flex justify-between text-sm">
                  <span>{{ cat.name }}</span>
                  <span class="font-medium">¥{{ cat.total.toFixed(0) }} ({{ cat.percentage }}%)</span>
                </div>
                <div class="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full mt-1">
                  <div class="h-full bg-primary rounded-full" :style="{ width: `${cat.percentage}%` }" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="report.unreasonable.length" class="card mb-4 border-l-4 border-danger">
          <h3 class="font-bold text-sm mb-3 text-danger">⚠️ 不合理消费识别</h3>
          <div class="space-y-2">
            <div v-for="(item, i) in report.unreasonable" :key="i" class="text-sm">
              <span class="inline-block bg-danger/10 text-danger text-xs px-2 py-0.5 rounded mr-2">{{ item.type }}</span>
              {{ item.description }}
            </div>
          </div>
        </div>

        <div class="card mb-4 border-l-4 border-primary">
          <h3 class="font-bold text-sm mb-3">💡 AI 省钱建议</h3>
          <ul class="space-y-2">
            <li v-for="(s, i) in report.suggestions" :key="i" class="text-sm text-gray-600 dark:text-gray-300 flex gap-2">
              <span class="text-primary shrink-0">{{ i + 1 }}.</span>
              {{ s }}
            </li>
          </ul>
        </div>
      </template>
    </div>
  </div>
</template>
