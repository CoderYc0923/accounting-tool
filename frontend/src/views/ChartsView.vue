<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Filler } from 'chart.js';
import { Pie, Bar, Line } from 'vue-chartjs';
import AppHeader from '@/components/AppHeader.vue';
import { reportApi } from '@/api';
import { useThemeStore } from '@/stores/user';
import {
  createLineGradient,
  getBarDatasetColors,
  getBaseChartOptions,
  getLineDatasetStyle,
  getPieSliceStyle,
  getRankAccentStyle,
  harmonizePieColors,
} from '@/config/chartTheme';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Filler);

const themeStore = useThemeStore();
const period = ref('month');
const chartRenderKey = ref(0);
const chartData = ref<{
  pieData: { name: string; color: string; value: number }[];
  barData: { date: string; expense: number; income: number }[];
  lineData: { month: string; total: number }[];
  topTransactions: { note: string; amount: number; category_name: string; category_icon: string }[];
} | null>(null);

onMounted(() => load());

watch(() => themeStore.isDark, () => {
  chartRenderKey.value += 1;
});

async function load() {
  const { data } = await reportApi.charts(period.value);
  chartData.value = data;
}

const pieOptions = computed(() => getBaseChartOptions('pie'));
const barOptions = computed(() => getBaseChartOptions('bar'));
const lineOptions = computed(() => getBaseChartOptions('line'));

const pieChart = computed(() => {
  if (!chartData.value?.pieData.length) return null;
  const sliceStyle = getPieSliceStyle();
  return {
    labels: chartData.value.pieData.map((d) => d.name),
    datasets: [{
      data: chartData.value.pieData.map((d) => Number(d.value)),
      backgroundColor: harmonizePieColors(chartData.value.pieData.map((d) => d.color)),
      ...sliceStyle,
    }],
  };
});

const barChart = computed(() => {
  if (!chartData.value?.barData.length) return null;
  const colors = getBarDatasetColors();
  return {
    labels: chartData.value.barData.map((d) => d.date.slice(5)),
    datasets: [
      {
        label: '支出',
        data: chartData.value.barData.map((d) => Number(d.expense)),
        backgroundColor: colors.expense,
        borderRadius: 4,
      },
      {
        label: '收入',
        data: chartData.value.barData.map((d) => Number(d.income)),
        backgroundColor: colors.income,
        borderRadius: 4,
      },
    ],
  };
});

const lineChart = computed(() => {
  if (!chartData.value?.lineData.length) return null;
  const lineStyle = getLineDatasetStyle();
  return {
    labels: chartData.value.lineData.map((d) => d.month),
    datasets: [{
      label: '月支出',
      data: chartData.value.lineData.map((d) => Number(d.total)),
      ...lineStyle,
      backgroundColor: createLineGradient,
    }],
  };
});

function rankStyle(index: number) {
  return getRankAccentStyle(index);
}
</script>

<template>
  <div>
    <AppHeader title="数据报表" show-back />
    <div class="page-container !pt-2">
      <van-tabs v-model:active="period" shrink animated @change="load">
        <van-tab title="本周" name="week" />
        <van-tab title="本月" name="month" />
        <van-tab title="本年" name="year" />
      </van-tabs>

      <template v-if="chartData">
        <div class="card mb-4 mt-4">
          <h3 class="font-bold text-sm mb-3">类目占比</h3>
          <div v-if="pieChart" class="h-56">
            <Pie :key="`pie-${chartRenderKey}`" :data="pieChart" :options="pieOptions" />
          </div>
          <van-empty v-else description="暂无数据" />
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">收支对比</h3>
          <div v-if="barChart" class="h-56">
            <Bar :key="`bar-${chartRenderKey}`" :data="barChart" :options="barOptions" />
          </div>
          <van-empty v-else description="暂无数据" />
        </div>

        <div class="card mb-4">
          <h3 class="font-bold text-sm mb-3">消费趋势（近6月）</h3>
          <div v-if="lineChart" class="h-48">
            <Line :key="`line-${chartRenderKey}`" :data="lineChart" :options="lineOptions" />
          </div>
          <van-empty v-else description="暂无数据" />
        </div>

        <div class="card">
          <h3 class="font-bold text-sm mb-3">高消费 TOP10</h3>
          <van-empty v-if="chartData.topTransactions.length === 0" description="暂无数据" />
          <van-cell-group v-else :border="false">
            <van-cell
              v-for="(t, i) in chartData.topTransactions"
              :key="i"
              :title="t.note || t.category_name"
              :label="t.category_name"
            >
              <template #icon>
                <span
                  class="rank-badge w-5 h-5 rounded-full flex items-center justify-center text-xs font-medium mr-2 shrink-0"
                  :style="rankStyle(i)"
                >{{ i + 1 }}</span>
                <span class="mr-2">{{ t.category_icon }}</span>
              </template>
              <template #value>
                <span class="font-bold tabular-nums">¥{{ Number(t.amount).toFixed(2) }}</span>
              </template>
            </van-cell>
          </van-cell-group>
        </div>
      </template>
    </div>
  </div>
</template>
