<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { showToast } from 'vant';
import AppHeader from '@/components/AppHeader.vue';
import AiQuickAsk from '@/components/AiQuickAsk.vue';
import { reportApi } from '@/api';

interface Report {
  period: string;
  totalExpense: number;
  totalIncome: number;
  savingsRate: string;
  narrative?: string;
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
  report.value = null;
  try {
    const { data } = await reportApi.aiReport(period.value);
    report.value = data;
  } catch {
    showToast('报告加载失败，请稍后重试');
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
    <AppHeader title="AI消费报告" show-back />
    <div class="page-container !pt-2">
      <van-tabs v-model:active="period" shrink animated @change="load">
        <van-tab v-for="p in ['day', 'week', 'month', 'quarter', 'year']" :key="p" :title="periodLabels[p]" :name="p" />
      </van-tabs>

      <div v-if="loading" class="flex justify-center py-20">
        <van-loading type="spinner" color="#36B37E">AI 分析中...</van-loading>
      </div>

      <template v-else-if="report">
        <div class="card mb-4 bg-gradient-to-br from-primary/10 to-transparent mt-4">
          <h3 class="font-bold mb-3">📊 {{ periodLabels[report.period] || '消费' }}概览</h3>
          <van-grid :column-num="3" :border="false">
            <van-grid-item>
              <p class="text-xs text-gray-500">支出</p>
              <p class="font-bold text-expense dark:text-red-400">¥{{ report.totalExpense.toFixed(0) }}</p>
            </van-grid-item>
            <van-grid-item>
              <p class="text-xs text-gray-500">收入</p>
              <p class="font-bold text-income">¥{{ report.totalIncome.toFixed(0) }}</p>
            </van-grid-item>
            <van-grid-item>
              <p class="text-xs text-gray-500">储蓄率</p>
              <p class="font-bold text-primary">{{ report.savingsRate }}%</p>
            </van-grid-item>
          </van-grid>
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">🏆 高支出类目 TOP5</h3>
          <van-empty v-if="report.topCategories.length === 0" description="暂无数据" />
          <div v-else class="space-y-3">
            <div v-for="(cat, i) in report.topCategories" :key="cat.name" class="flex items-center gap-3">
              <span class="text-gray-400 w-5 text-sm">{{ i + 1 }}</span>
              <span class="text-xl">{{ cat.icon }}</span>
              <div class="flex-1">
                <div class="flex justify-between text-sm">
                  <span>{{ cat.name }}</span>
                  <span class="font-medium">¥{{ cat.total.toFixed(0) }} ({{ cat.percentage }}%)</span>
                </div>
                <van-progress
                  :percentage="Number(cat.percentage)"
                  color="#36B37E"
                  :show-pivot="false"
                  stroke-width="6"
                  class="!mt-1"
                />
              </div>
            </div>
          </div>
        </div>

        <div v-if="report.narrative" class="card mb-4 border-l-4 border-primary">
          <h3 class="font-bold text-sm mb-3">📝 AI 解读</h3>
          <p class="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
            {{ report.narrative }}
          </p>
        </div>

        <div v-if="report.unreasonable.length" class="card mb-4 border-l-4 border-danger">
          <h3 class="font-bold text-sm mb-3 text-danger">⚠️ 不合理消费识别</h3>
          <div class="space-y-2">
            <div v-for="(item, i) in report.unreasonable" :key="i" class="text-sm flex items-start gap-2">
              <van-tag type="danger" size="medium">{{ item.type }}</van-tag>
              <span>{{ item.description }}</span>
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

        <AiQuickAsk class="mb-4" context-type="report" placeholder="针对这份报告提问…" />
      </template>
    </div>
  </div>
</template>
