<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';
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
const mode = ref('quick');
const text = ref('');
const parsing = ref(false);
const parsed = ref<ParsedResult | null>(null);
const categories = ref<Category[]>([]);
const saving = ref(false);
const showCategoryPicker = ref(false);
const showDatePicker = ref(false);
const datePickerValue = ref<string[]>([]);

const form = ref({
  amount: '',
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

const leafCategories = computed(() => categories.value.filter((c) => c.parent_id));

const categoryLabel = computed(() => {
  const cat = leafCategories.value.find((c) => c.id === form.value.categoryId);
  return cat ? `${cat.icon} ${cat.name}` : '';
});

const categoryPickerColumns = computed(() =>
  leafCategories.value.map((c) => ({ text: `${c.icon} ${c.name}`, value: c.id })),
);

async function parseText() {
  if (!text.value.trim()) return;
  parsing.value = true;
  try {
    const { data } = await transactionApi.parse(text.value);
    parsed.value = data;
    form.value = {
      amount: String(data.amount),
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

function onCategoryConfirm({ selectedOptions }: { selectedOptions: { value: string }[] }) {
  form.value.categoryId = selectedOptions[0]?.value ?? '';
  showCategoryPicker.value = false;
}

function openDatePicker() {
  datePickerValue.value = form.value.transactionDate.split('-');
  showDatePicker.value = true;
}

function onDateConfirm({ selectedValues }: { selectedValues: string[] }) {
  form.value.transactionDate = selectedValues.join('-');
  showDatePicker.value = false;
}

async function save() {
  const amount = Number(form.value.amount);
  if (!amount || !form.value.categoryId) {
    showToast('请填写金额并选择类目');
    return;
  }
  saving.value = true;
  try {
    await transactionApi.create({
      amount,
      categoryId: form.value.categoryId,
      type: form.value.type,
      note: form.value.note,
      transactionDate: form.value.transactionDate,
      scope: form.value.scope,
      learnKeyword: form.value.note.slice(0, 20),
    });
    showToast('记账成功');
    router.push('/');
  } catch {
    /* error handled */
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div>
    <AppHeader title="记账" />
    <div class="page-container !pt-2">
      <van-tabs v-model:active="mode" shrink animated class="mb-4">
        <van-tab title="⚡ 极速记账" name="quick" />
        <van-tab title="✏️ 手动补录" name="manual" />
      </van-tabs>

      <div v-if="mode === 'quick'" class="space-y-4">
        <div class="card">
          <p class="text-sm text-gray-500 mb-2">输入消费文本，AI 自动识别</p>
          <van-field
            v-model="text"
            type="textarea"
            rows="3"
            autosize
            placeholder="例如：奶茶18元、地铁6元、午餐35"
          />
          <van-button
            type="primary"
            block
            round
            class="!mt-3"
            :loading="parsing"
            @click="parseText"
          >
            🤖 AI 智能识别
          </van-button>
        </div>

        <div v-if="parsed" class="card border-2 border-primary/30">
          <h3 class="font-bold text-sm mb-3 text-primary">AI 识别结果</h3>
          <van-cell-group :border="false">
            <van-cell title="金额" :value="`¥${parsed.amount}`" />
            <van-cell title="类目" :value="parsed.categoryName" />
            <van-cell title="类型" :value="parsed.type === 'income' ? '收入' : '支出'" />
            <van-cell title="日期" :value="parsed.transactionDate" />
            <van-cell v-if="parsed.note" title="备注" :value="parsed.note" />
          </van-cell-group>
        </div>
      </div>

      <div class="card space-y-1 mt-4">
        <van-cell title="类型">
          <template #value>
            <van-radio-group v-model="form.type" direction="horizontal">
              <van-radio name="expense">支出</van-radio>
              <van-radio name="income">收入</van-radio>
            </van-radio-group>
          </template>
        </van-cell>

        <van-field
          v-model="form.amount"
          type="number"
          label="金额"
          placeholder="0.00"
          input-align="right"
        />

        <van-field
          :model-value="categoryLabel"
          is-link
          readonly
          label="类目"
          placeholder="选择类目"
          @click="showCategoryPicker = true"
        />

        <van-field
          :model-value="form.transactionDate"
          is-link
          readonly
          label="日期"
          @click="openDatePicker"
        />

        <van-field
          v-model="form.note"
          label="备注"
          placeholder="添加备注"
          clearable
        />

        <van-button
          type="primary"
          block
          round
          size="large"
          class="!mt-4"
          :loading="saving"
          @click="save"
        >
          确认记账
        </van-button>
      </div>
    </div>

    <van-popup v-model:show="showCategoryPicker" position="bottom" round>
      <van-picker
        :columns="categoryPickerColumns"
        @confirm="onCategoryConfirm"
        @cancel="showCategoryPicker = false"
      />
    </van-popup>

    <van-popup v-model:show="showDatePicker" position="bottom" round>
      <van-date-picker
        v-model="datePickerValue"
        title="选择日期"
        @confirm="onDateConfirm"
        @cancel="showDatePicker = false"
      />
    </van-popup>
  </div>
</template>
