<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { reportApi } from '@/api';
import BudgetProgress from '@/components/BudgetProgress.vue';
import RiskBadge from '@/components/RiskBadge.vue';

interface DashboardData {
  nickname: string;
  today: { expense: number; income: number };
  month: {
    expense: number;
    income: number;
    budget: number;
    budgetRemaining: number;
    budgetUsage: string;
  };
  categoryBreakdown: { name: string; icon: string; color: string; total: number }[];
  recentTrend: { date: string; expense: number }[];
  risk: {
    level: 'normal' | 'warning' | 'danger';
    message: string;
    suggestions: string[];
    predictedTotal: number;
  };
}

const data = ref<DashboardData | null>(null);
const loading = ref(true);

onMounted(async () => {
  try {
    const { data: res } = await reportApi.dashboard();
    data.value = res;
  } catch {
    /* handled by interceptor */
  } finally {
    loading.value = false;
  }
});

function formatMoney(n: number) {
  return n.toFixed(2);
}
</script>

<template>
  <div class="page-container">
    <div v-if="loading" class="text-center py-20 text-gray-400">加载中...</div>

    <template v-else-if="data">
      <!-- 顶部问候 -->
      <div class="mb-5">
        <p class="text-gray-500 dark:text-gray-400 text-sm">你好，</p>
        <h2 class="text-xl font-bold">{{ data.nickname || '记账达人' }}</h2>
      </div>

      <!-- 预算卡片 -->
      <div class="card mb-4 bg-gradient-to-br from-primary to-primary/80 text-white !shadow-lg">
        <div class="flex justify-between items-start mb-4">
          <div>
            <p class="text-white/80 text-sm">本月预算剩余</p>
            <p class="text-3xl font-bold mt-1">¥{{ formatMoney(data.month.budgetRemaining) }}</p>
          </div>
          <div class="text-right">
            <p class="text-white/80 text-sm">已用 {{ data.month.budgetUsage }}%</p>
            <p class="text-sm mt-1">总预算 ¥{{ formatMoney(data.month.budget) }}</p>
          </div>
        </div>
        <div class="h-2 bg-white/20 rounded-full overflow-hidden">
          <div
            class="h-full bg-white rounded-full transition-all"
            :style="{ width: `${Math.min(Number(data.month.budgetUsage), 100)}%` }"
          />
        </div>
      </div>

      <!-- 风险预警 -->
      <RiskBadge :level="data.risk.level" :message="data.risk.message" class="mb-4" />

      <!-- 今日收支 -->
      <div class="grid grid-cols-2 gap-3 mb-4">
        <div class="card text-center">
          <p class="text-xs text-gray-500 mb-1">今日支出</p>
          <p class="text-xl font-bold text-expense dark:text-gray-100">¥{{ formatMoney(data.today.expense) }}</p>
        </div>
        <div class="card text-center">
          <p class="text-xs text-gray-500 mb-1">今日收入</p>
          <p class="text-xl font-bold text-income">¥{{ formatMoney(data.today.income) }}</p>
        </div>
      </div>

      <!-- 本月概览 -->
      <div class="card mb-4">
        <h3 class="font-bold mb-3">本月概览</h3>
        <div class="flex justify-between text-sm mb-2">
          <span class="text-gray-500">支出</span>
          <span class="font-medium text-expense dark:text-red-400">-¥{{ formatMoney(data.month.expense) }}</span>
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-gray-500">收入</span>
          <span class="font-medium text-income">+¥{{ formatMoney(data.month.income) }}</span>
        </div>
        <BudgetProgress
          v-if="data.month.budget > 0"
          class="mt-4"
          :value="data.month.expense"
          :max="data.month.budget"
          label="预算消耗"
        />
      </div>

      <!-- 类目概览 -->
      <div class="card mb-4">
        <div class="flex justify-between items-center mb-3">
          <h3 class="font-bold">类目消费</h3>
          <router-link to="/charts" class="text-primary text-sm">查看报表 →</router-link>
        </div>
        <div v-if="data.categoryBreakdown.length === 0" class="text-gray-400 text-sm text-center py-4">
          暂无消费数据
        </div>
        <div v-else class="space-y-3">
          <div
            v-for="cat in data.categoryBreakdown"
            :key="cat.name"
            class="flex items-center gap-3"
          >
            <span class="text-xl">{{ cat.icon }}</span>
            <div class="flex-1">
              <div class="flex justify-between text-sm">
                <span>{{ cat.name }}</span>
                <span class="font-medium">¥{{ Number(cat.total).toFixed(0) }}</span>
              </div>
              <div class="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full mt-1 overflow-hidden">
                <div
                  class="h-full rounded-full"
                  :style="{ width: `${(Number(cat.total) / data.month.expense * 100) || 0}%`, backgroundColor: cat.color }"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 快捷入口 -->
      <div class="grid grid-cols-4 gap-3 mb-4">
        <router-link to="/report" class="card text-center py-3 !p-2">
          <span class="text-2xl">🤖</span>
          <p class="text-xs mt-1 text-gray-500">AI报告</p>
        </router-link>
        <router-link to="/budget" class="card text-center py-3 !p-2">
          <span class="text-2xl">🎯</span>
          <p class="text-xs mt-1 text-gray-500">预算</p>
        </router-link>
        <router-link to="/family" class="card text-center py-3 !p-2">
          <span class="text-2xl">👨‍👩‍👧</span>
          <p class="text-xs mt-1 text-gray-500">家庭</p>
        </router-link>
        <router-link to="/categories" class="card text-center py-3 !p-2">
          <span class="text-2xl">🏷️</span>
          <p class="text-xs mt-1 text-gray-500">类目</p>
        </router-link>
      </div>

      <!-- AI建议 -->
      <div v-if="data.risk.suggestions.length" class="card mb-4 border-l-4 border-primary">
        <h3 class="font-bold text-sm mb-2">💡 AI 节流建议</h3>
        <ul class="text-sm text-gray-600 dark:text-gray-300 space-y-1">
          <li v-for="(s, i) in data.risk.suggestions" :key="i">· {{ s }}</li>
        </ul>
      </div>
    </template>
  </div>
</template>
