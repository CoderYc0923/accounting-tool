<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { appConfirm } from '@/composables/useAppConfirm';
import { showToast } from 'vant';
import AppHeader from '@/components/AppHeader.vue';
import BudgetProgress from '@/components/BudgetProgress.vue';
import { budgetApi, categoryApi, aiApi } from '@/api';

interface BudgetSuggestion {
  analysis: string;
  totalSuggestion: number;
  categorySuggestions: { categoryName: string; suggestedAmount: number; reason: string }[];
  tips: string[];
}

interface BudgetData {
  month: string;
  totalBudget: number;
  totalSpent: number;
  categoryBudgets: {
    id: string;
    category_id: string;
    category_name: string;
    category_icon: string;
    amount: number;
    spent: number;
  }[];
}

interface Category {
  id: string;
  name: string;
  icon: string;
  parent_id: string | null;
}

const data = ref<BudgetData | null>(null);
const categories = ref<Category[]>([]);
const totalInput = ref('');
const showCategoryBudget = ref(false);
const showCategoryPicker = ref(false);
const selectedCategory = ref('');
const categoryAmount = ref('');
const aiSuggestion = ref<BudgetSuggestion | null>(null);
const loadingAi = ref(false);

onMounted(load);

async function load() {
  const [budgetRes, catRes] = await Promise.all([budgetApi.get(), categoryApi.list()]);
  data.value = budgetRes.data;
  totalInput.value = String(budgetRes.data.totalBudget || '');
  categories.value = catRes.data.filter((c: Category) => c.parent_id);
}

const categoryLabel = computed(() => {
  const cat = categories.value.find((c) => c.id === selectedCategory.value);
  return cat ? `${cat.icon} ${cat.name}` : '';
});

const categoryPickerColumns = computed(() =>
  categories.value.map((c) => ({ text: `${c.icon} ${c.name}`, value: c.id })),
);

async function saveTotal() {
  await budgetApi.setTotal(Number(totalInput.value));
  showToast('已保存');
  await load();
}

async function saveCategoryBudget() {
  if (!selectedCategory.value || !categoryAmount.value) {
    showToast('请选择类目并填写金额');
    return;
  }
  await budgetApi.setCategory(selectedCategory.value, Number(categoryAmount.value));
  showCategoryBudget.value = false;
  showToast('类目预算已设置');
  await load();
}

function onCategoryConfirm({ selectedOptions }: { selectedOptions: { value: string }[] }) {
  selectedCategory.value = selectedOptions[0]?.value ?? '';
  showCategoryPicker.value = false;
}

async function resetBudget() {
  try {
    await appConfirm({ title: '确认重置', message: '确定重置本月预算？' });
    await budgetApi.reset();
    showToast('已重置');
    await load();
  } catch {
    /* cancelled */
  }
}

async function loadAiSuggestion() {
  loadingAi.value = true;
  try {
    const { data } = await aiApi.budgetSuggestions();
    aiSuggestion.value = data;
  } catch {
    showToast('AI 建议获取失败');
  } finally {
    loadingAi.value = false;
  }
}

async function adoptSuggestion() {
  if (!aiSuggestion.value) return;
  await aiApi.applyBudgetSuggestions({
    totalAmount: aiSuggestion.value.totalSuggestion,
    categories: aiSuggestion.value.categorySuggestions.map((c) => ({
      categoryName: c.categoryName,
      amount: c.suggestedAmount,
    })),
  });
  showToast('已采纳 AI 建议');
  await load();
}
</script>

<template>
  <div>
    <AppHeader title="预算设置" show-back />
    <div class="page-container !pt-2">
      <div v-if="data" class="space-y-4">
        <div class="card">
          <h3 class="font-bold mb-3">月度总预算</h3>
          <van-field v-model="totalInput" type="number" label="金额" placeholder="设置月度总预算">
            <template #button>
              <van-button size="small" type="primary" @click="saveTotal">保存</van-button>
            </template>
          </van-field>
          <BudgetProgress
            v-if="data.totalBudget > 0"
            class="mt-4"
            :value="data.totalSpent"
            :max="data.totalBudget"
            label="本月消耗"
          />
          <p class="text-sm text-gray-500 mt-2">
            剩余 ¥{{ (data.totalBudget - data.totalSpent).toFixed(2) }}
          </p>
        </div>

        <div class="card">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-bold">类目细分预算</h3>
            <van-button size="small" type="primary" plain @click="showCategoryBudget = true">+ 添加</van-button>
          </div>
          <van-empty v-if="data.categoryBudgets.length === 0" description="暂未设置类目预算" />
          <div v-else class="space-y-4">
            <div v-for="b in data.categoryBudgets" :key="b.id">
              <BudgetProgress
                :label="`${b.category_icon} ${b.category_name}`"
                :value="b.spent"
                :max="b.amount"
              />
            </div>
          </div>
        </div>

        <van-button block plain type="warning" @click="resetBudget">重置本月预算</van-button>

        <div class="card">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-bold">🤖 AI 预算建议</h3>
            <van-button size="small" type="primary" plain :loading="loadingAi" @click="loadAiSuggestion">
              生成建议
            </van-button>
          </div>
          <template v-if="aiSuggestion">
            <p class="text-sm text-gray-600 dark:text-gray-300 mb-3">{{ aiSuggestion.analysis }}</p>
            <p class="text-sm font-medium mb-2">建议总预算：¥{{ aiSuggestion.totalSuggestion }}</p>
            <ul class="text-sm space-y-2 mb-3">
              <li v-for="c in aiSuggestion.categorySuggestions" :key="c.categoryName">
                {{ c.categoryName }} ¥{{ c.suggestedAmount }} — {{ c.reason }}
              </li>
            </ul>
            <van-button block type="primary" size="small" @click="adoptSuggestion">一键采纳</van-button>
          </template>
          <p v-else class="text-sm text-gray-400">点击「生成建议」获取 AI 预算分析</p>
        </div>
      </div>
    </div>

    <van-popup v-model:show="showCategoryBudget" position="bottom" round :style="{ padding: '16px' }">
      <h3 class="font-bold mb-4">设置类目预算</h3>
      <van-field
        :model-value="categoryLabel"
        is-link
        readonly
        label="类目"
        placeholder="选择类目"
        @click="showCategoryPicker = true"
      />
      <van-field v-model="categoryAmount" type="number" label="金额" placeholder="预算金额" class="!mt-2" />
      <div class="flex gap-2 mt-4">
        <van-button block @click="showCategoryBudget = false">取消</van-button>
        <van-button block type="primary" @click="saveCategoryBudget">确认</van-button>
      </div>
    </van-popup>

    <van-popup v-model:show="showCategoryPicker" position="bottom" round>
      <van-picker
        :columns="categoryPickerColumns"
        @confirm="onCategoryConfirm"
        @cancel="showCategoryPicker = false"
      />
    </van-popup>
  </div>
</template>
