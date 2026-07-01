<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, LineElement, PointElement } from 'chart.js';
import { Pie, Bar, Line } from 'vue-chartjs';
import AppHeader from '@/components/AppHeader.vue';
import { reportApi } from '@/api';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, LineElement, PointElement);

const period = ref('month');
const chartData = ref<{
  pieData: { name: string; color: string; value: number }[];
  barData: { date: string; expense: number; income: number }[];
  lineData: { month: string; total: number }[];
  topTransactions: { note: string; amount: number; category_name: string; category_icon: string }[];
} | null>(null);

onMounted(() => load());
async function load() {
  const { data } = await reportApi.charts(period.value);
  chartData.value = data;
}

const pieChart = computed(() => {
  if (!chartData.value?.pieData.length) return null;
  return {
    labels: chartData.value.pieData.map((d) => d.name),
    datasets: [{
      data: chartData.value.pieData.map((d) => Number(d.value)),
      backgroundColor: chartData.value.pieData.map((d) => d.color),
    }],
  };
});

const barChart = computed(() => {
  if (!chartData.value?.barData.length) return null;
  return {
    labels: chartData.value.barData.map((d) => d.date.slice(5)),
    datasets: [
      { label: '支出', data: chartData.value.barData.map((d) => Number(d.expense)), backgroundColor: '#1D2129' },
      { label: '收入', data: chartData.value.barData.map((d) => Number(d.income)), backgroundColor: '#00B42A' },
    ],
  };
});

const lineChart = computed(() => {
  if (!chartData.value?.lineData.length) return null;
  return {
    labels: chartData.value.lineData.map((d) => d.month),
    datasets: [{
      label: '月支出',
      data: chartData.value.lineData.map((d) => Number(d.total)),
      borderColor: '#36B37E',
      backgroundColor: '#36B37E20',
      fill: true,
      tension: 0.4,
    }],
  };
});

const chartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' as const, labels: { boxWidth: 12, font: { size: 11 } } } } };
</script>

<template>
  <div>
    <AppHeader title="数据报表" />
    <div class="page-container !pt-2">
      <div class="flex gap-2 mb-4 overflow-x-auto">
        <button
          v-for="p in [{ v: 'week', l: '本周' }, { v: 'month', l: '本月' }, { v: 'year', l: '本年' }]"
          :key="p.v"
          class="px-4 py-1.5 rounded-full text-sm whitespace-nowrap"
          :class="period === p.v ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800'"
          @click="period = p.v; load()"
        >{{ p.l }}</button>
      </div>

      <template v-if="chartData">
        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">类目占比</h3>
          <div v-if="pieChart" class="h-56">
            <Pie :data="pieChart" :options="chartOptions" />
          </div>
          <p v-else class="text-gray-400 text-sm text-center py-8">暂无数据</p>
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">收支对比</h3>
          <div v-if="barChart" class="h-56">
            <Bar :data="barChart" :options="chartOptions" />
          </div>
          <p v-else class="text-gray-400 text-sm text-center py-8">暂无数据</p>
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">消费趋势（近6月）</h3>
          <div v-if="lineChart" class="h-48">
            <Line :data="lineChart" :options="{ ...chartOptions, plugins: { legend: { display: false } } }" />
          </div>
          <p v-else class="text-gray-400 text-sm text-center py-8">暂无数据</p>
        </div>

        <div class="card">
          <h3 class="font-bold text-sm mb-3">高消费 TOP10</h3>
          <div v-if="chartData.topTransactions.length === 0" class="text-gray-400 text-sm text-center py-4">暂无数据</div>
          <div v-else class="space-y-2">
            <div
              v-for="(t, i) in chartData.topTransactions"
              :key="i"
              class="flex items-center justify-between text-sm py-1.5 border-b border-gray-50 dark:border-gray-800 last:border-0"
            >
              <div class="flex items-center gap-2">
                <span class="text-gray-400 w-5">{{ i + 1 }}</span>
                <span>{{ t.category_icon }}</span>
                <span class="truncate max-w-[160px]">{{ t.note || t.category_name }}</span>
              </div>
              <span class="font-bold">¥{{ Number(t.amount).toFixed(2) }}</span>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
