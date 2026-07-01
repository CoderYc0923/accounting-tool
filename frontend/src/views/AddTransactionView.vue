<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '@/components/AppHeader.vue';
import { transactionApi, categoryApi } from '@/api';

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: string;
  parent_id: string | null;
}

interface ParsedResult {
  amount: number;
  type: string;
  categoryId: string | null;
  categoryName: string;
  note: string;
  transactionDate: string;
}

const router = useRouter();
const mode = ref<'quick' | 'manual'>('quick');
const text = ref('');
const parsing = ref(false);
const parsed = ref<ParsedResult | null>(null);
const categories = ref<Category[]>([]);
const saving = ref(false);

const form = ref({
  amount: 0,
  categoryId: '',
  type: 'expense',
  note: '',
  transactionDate: new Date().toISOString().slice(0, 10),
  scope: 'personal',
});

onMounted(async () => {
  const { data } = await categoryApi.list();
  categories.value = data.filter((c: Category) => c.parent_id);
});

async function parseText() {
  if (!text.value.trim()) return;
  parsing.value = true;
  try {
    const { data } = await transactionApi.parse(text.value);
    parsed.value = data;
    form.value = {
      amount: data.amount,
      categoryId: data.categoryId || '',
      type: data.type,
      note: data.note,
      transactionDate: data.transactionDate,
      scope: 'personal',
    };
  } catch {
    /* error handled */
  } finally {
    parsing.value = false;
  }
}

async function save() {
  if (!form.value.amount || !form.value.categoryId) return;
  saving.value = true;
  try {
    await transactionApi.create({
      ...form.value,
      learnKeyword: form.value.note.slice(0, 20),
    });
    router.push('/');
  } catch {
    /* error handled */
  } finally {
    saving.value = false;
  }
}

const leafCategories = () => categories.value.filter((c) => c.parent_id);
</script>

<template>
  <div>
    <AppHeader title="记账" />
    <div class="page-container !pt-2">
      <div class="flex mb-4 bg-gray-100 dark:bg-gray-800 rounded-btn p-1">
        <button
          class="flex-1 py-2 rounded-btn text-sm font-medium"
          :class="mode === 'quick' ? 'bg-white dark:bg-gray-700 shadow-sm' : ''"
          @click="mode = 'quick'"
        >⚡ 极速记账</button>
        <button
          class="flex-1 py-2 rounded-btn text-sm font-medium"
          :class="mode === 'manual' ? 'bg-white dark:bg-gray-700 shadow-sm' : ''"
          @click="mode = 'manual'"
        >✏️ 手动补录</button>
      </div>

      <!-- 极速记账 -->
      <div v-if="mode === 'quick'" class="space-y-4">
        <div class="card">
          <label class="text-sm text-gray-500 mb-2 block">输入消费文本，AI 自动识别</label>
          <textarea
            v-model="text"
            class="input-field min-h-[80px] resize-none"
            placeholder="例如：奶茶18元、地铁6元、午餐35"
            @keyup.enter="parseText"
          />
          <button class="btn-primary w-full mt-3" :disabled="parsing" @click="parseText">
            {{ parsing ? 'AI识别中...' : '🤖 AI 智能识别' }}
          </button>
        </div>

        <div v-if="parsed" class="card border-2 border-primary/30">
          <h3 class="font-bold text-sm mb-3 text-primary">AI 识别结果</h3>
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span class="text-gray-500">金额</span>
              <p class="font-bold text-lg">¥{{ parsed.amount }}</p>
            </div>
            <div>
              <span class="text-gray-500">类目</span>
              <p class="font-medium">{{ parsed.categoryName }}</p>
            </div>
            <div>
              <span class="text-gray-500">类型</span>
              <p>{{ parsed.type === 'income' ? '收入' : '支出' }}</p>
            </div>
            <div>
              <span class="text-gray-500">日期</span>
              <p>{{ parsed.transactionDate }}</p>
            </div>
          </div>
          <p v-if="parsed.note" class="text-sm text-gray-500 mt-2">备注：{{ parsed.note }}</p>
        </div>
      </div>

      <!-- 手动补录 / 编辑表单 -->
      <div class="card space-y-4 mt-4">
        <div>
          <label class="text-sm text-gray-500 mb-1 block">类型</label>
          <div class="flex gap-2">
            <button
              class="flex-1 py-2 rounded-btn text-sm font-medium border"
              :class="form.type === 'expense' ? 'border-expense bg-expense/5 text-expense' : 'border-gray-200 dark:border-gray-700'"
              @click="form.type = 'expense'"
            >支出</button>
            <button
              class="flex-1 py-2 rounded-btn text-sm font-medium border"
              :class="form.type === 'income' ? 'border-income bg-income/5 text-income' : 'border-gray-200 dark:border-gray-700'"
              @click="form.type = 'income'"
            >收入</button>
          </div>
        </div>

        <div>
          <label class="text-sm text-gray-500 mb-1 block">金额</label>
          <input v-model.number="form.amount" type="number" step="0.01" class="input-field text-2xl font-bold" placeholder="0.00" />
        </div>

        <div>
          <label class="text-sm text-gray-500 mb-1 block">类目</label>
          <select v-model="form.categoryId" class="input-field">
            <option value="">选择类目</option>
            <option v-for="cat in leafCategories()" :key="cat.id" :value="cat.id">
              {{ cat.icon }} {{ cat.name }}
            </option>
          </select>
        </div>

        <div>
          <label class="text-sm text-gray-500 mb-1 block">日期</label>
          <input v-model="form.transactionDate" type="date" class="input-field" />
        </div>

        <div>
          <label class="text-sm text-gray-500 mb-1 block">备注</label>
          <input v-model="form.note" class="input-field" placeholder="添加备注" />
        </div>

        <button class="btn-primary w-full text-lg py-3" :disabled="saving" @click="save">
          {{ saving ? '保存中...' : '确认记账' }}
        </button>
      </div>
    </div>
  </div>
</template>
