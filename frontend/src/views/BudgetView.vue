<script setup lang="ts">
import { ref, onMounted } from 'vue';
import AppHeader from '@/components/AppHeader.vue';
import BudgetProgress from '@/components/BudgetProgress.vue';
import { budgetApi, categoryApi } from '@/api';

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
const totalInput = ref(0);
const showCategoryBudget = ref(false);
const selectedCategory = ref('');
const categoryAmount = ref(0);

onMounted(load);

async function load() {
  const [budgetRes, catRes] = await Promise.all([budgetApi.get(), categoryApi.list()]);
  data.value = budgetRes.data;
  totalInput.value = budgetRes.data.totalBudget;
  categories.value = catRes.data.filter((c: Category) => c.parent_id);
}

async function saveTotal() {
  await budgetApi.setTotal(totalInput.value);
  await load();
}

async function saveCategoryBudget() {
  if (!selectedCategory.value || !categoryAmount.value) return;
  await budgetApi.setCategory(selectedCategory.value, categoryAmount.value);
  showCategoryBudget.value = false;
  await load();
}

async function resetBudget() {
  if (!confirm('确定重置本月预算？')) return;
  await budgetApi.reset();
  await load();
}
</script>

<template>
  <div>
    <AppHeader title="预算设置" />
    <div class="page-container !pt-2">
      <div v-if="data" class="space-y-4">
        <div class="card">
          <h3 class="font-bold mb-3">月度总预算</h3>
          <div class="flex gap-2">
            <input v-model.number="totalInput" type="number" class="input-field flex-1" placeholder="设置月度总预算" />
            <button class="btn-primary px-6" @click="saveTotal">保存</button>
          </div>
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
            <button class="text-primary text-sm" @click="showCategoryBudget = true">+ 添加</button>
          </div>
          <div v-if="data.categoryBudgets.length === 0" class="text-gray-400 text-sm text-center py-4">
            暂未设置类目预算
          </div>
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

        <button class="btn-outline w-full text-warning" @click="resetBudget">重置本月预算</button>
      </div>
    </div>

    <div v-if="showCategoryBudget" class="fixed inset-0 bg-black/40 z-50 flex items-end" @click.self="showCategoryBudget = false">
      <div class="bg-white dark:bg-gray-900 w-full max-w-lg mx-auto rounded-t-2xl p-6 safe-bottom">
        <h3 class="font-bold mb-4">设置类目预算</h3>
        <select v-model="selectedCategory" class="input-field mb-3">
          <option value="">选择类目</option>
          <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.icon }} {{ cat.name }}</option>
        </select>
        <input v-model.number="categoryAmount" type="number" class="input-field mb-4" placeholder="预算金额" />
        <div class="flex gap-2">
          <button class="btn-outline flex-1" @click="showCategoryBudget = false">取消</button>
          <button class="btn-primary flex-1" @click="saveCategoryBudget">确认</button>
        </div>
      </div>
    </div>
  </div>
</template>
