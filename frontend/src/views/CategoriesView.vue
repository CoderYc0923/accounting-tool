<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { vantConfirm, showToast } from '@/composables/useVantFeedback';
import AppHeader from '@/components/AppHeader.vue';
import { categoryApi } from '@/api';

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: string;
  parent_id: string | null;
  is_system: number;
}

interface LearningRule {
  id: string;
  keyword: string;
  category_name: string;
  enabled: number;
  hit_count: number;
}

const categories = ref<Category[]>([]);
const rules = ref<LearningRule[]>([]);
const tab = ref('list');
const showForm = ref(false);
const showParentPicker = ref(false);
const formMode = ref<'add' | 'edit'>('add');
const editingId = ref<string | null>(null);

const catForm = ref({
  name: '',
  icon: '📦',
  color: '#36B37E',
  type: 'expense',
  parentId: '' as string,
});

onMounted(load);

async function load() {
  const [catRes, ruleRes] = await Promise.all([categoryApi.list(), categoryApi.learningRules()]);
  categories.value = catRes.data;
  rules.value = ruleRes.data;
}

const parentCategories = () => categories.value.filter((c) => !c.parent_id);
const childrenOf = (parentId: string) => categories.value.filter((c) => c.parent_id === parentId);
const isCustom = (c: Category) => !c.is_system;

const parentPickerColumns = computed(() =>
  parentCategories().map((p) => ({ text: p.name, value: p.id })),
);

const parentPickerLabel = computed(() => {
  const p = parentCategories().find((c) => c.id === catForm.value.parentId);
  return p?.name ?? '选择一级分组';
});

function resetForm() {
  catForm.value = {
    name: '',
    icon: '📦',
    color: '#36B37E',
    type: 'expense',
    parentId: parentCategories()[0]?.id ?? '',
  };
  editingId.value = null;
  formMode.value = 'add';
}

function openAdd() {
  resetForm();
  showForm.value = true;
}

function openEdit(cat: Category) {
  formMode.value = 'edit';
  editingId.value = cat.id;
  catForm.value = {
    name: cat.name,
    icon: cat.icon,
    color: cat.color,
    type: cat.type,
    parentId: cat.parent_id ?? parentCategories()[0]?.id ?? '',
  };
  showForm.value = true;
}

function onParentPicked({ selectedValues }: { selectedValues: string[] }) {
  catForm.value.parentId = selectedValues[0] ?? '';
  showParentPicker.value = false;
}

async function saveCategory() {
  if (!catForm.value.name.trim()) {
    showToast('请输入类目名称');
    return;
  }

  if (formMode.value === 'edit' && editingId.value) {
    await categoryApi.update(editingId.value, {
      name: catForm.value.name.trim(),
      icon: catForm.value.icon,
      color: catForm.value.color,
    });
    showToast('已更新');
  } else {
    await categoryApi.create({
      name: catForm.value.name.trim(),
      icon: catForm.value.icon,
      color: catForm.value.color,
      type: catForm.value.type,
      parentId: catForm.value.parentId || null,
    });
    showToast('已添加');
  }

  showForm.value = false;
  resetForm();
  await load();
}

async function deleteCategory(id: string) {
  try {
    await vantConfirm({ title: '确认删除', message: '确定删除此类目？' });
    await categoryApi.delete(id);
    showToast('已删除');
    await load();
  } catch {
    /* cancelled */
  }
}

async function toggleRule(id: string, enabled: boolean) {
  await categoryApi.toggleRule(id, enabled);
  await load();
}

async function deleteRule(id: string) {
  try {
    await vantConfirm({ title: '确认删除', message: '确定删除此规则？' });
    await categoryApi.deleteRule(id);
    showToast('已删除');
    await load();
  } catch {
    /* cancelled */
  }
}
</script>

<template>
  <div>
    <AppHeader title="类目管理" show-back>
      <template #right>
        <van-button size="small" type="primary" plain @click="openAdd">+ 新增</van-button>
      </template>
    </AppHeader>
    <div class="page-container !pt-2">
      <van-tabs v-model:active="tab" shrink animated class="mb-4">
        <van-tab title="类目列表" name="list" />
        <van-tab title="AI学习规则" name="rules" />
      </van-tabs>

      <div v-if="tab === 'list'" class="space-y-4">
        <div v-for="parent in parentCategories()" :key="parent.id" class="card">
          <div class="flex items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xl">{{ parent.icon }}</span>
              <span class="font-bold truncate">{{ parent.name }}</span>
              <van-tag v-if="parent.is_system" type="default" size="medium">系统</van-tag>
            </div>
            <div v-if="isCustom(parent)" class="flex gap-1 shrink-0">
              <van-button size="mini" plain type="primary" @click="openEdit(parent)">编辑</van-button>
              <van-button size="mini" plain type="danger" @click="deleteCategory(parent.id)">
                删除
              </van-button>
            </div>
          </div>

          <van-swipe-cell
            v-for="child in childrenOf(parent.id)"
            :key="child.id"
            class="mb-2 rounded-lg overflow-hidden"
            :right-width="isCustom(child) ? 130 : 0"
          >
            <div
              class="flex items-center gap-2 py-2 px-1 rounded-lg"
              :style="{ borderLeft: `3px solid ${child.color}` }"
            >
              <span>{{ child.icon }}</span>
              <span class="text-sm">{{ child.name }}</span>
            </div>
            <template v-if="isCustom(child)" #right>
              <van-button
                square
                type="primary"
                text="编辑"
                class="!h-full"
                :style="{ width: '65px' }"
                @click="openEdit(child)"
              />
              <van-button
                square
                type="danger"
                text="删除"
                class="swipe-delete-btn !h-full"
                :style="{ width: '65px' }"
                @click="deleteCategory(child.id)"
              />
            </template>
          </van-swipe-cell>

          <p v-if="!childrenOf(parent.id).length" class="text-xs text-gray-400">暂无子类目</p>
        </div>
      </div>

      <div v-else>
        <van-empty v-if="rules.length === 0" description="暂无学习规则，修改账单分类后 AI 会自动学习" />
        <van-cell-group v-else inset class="!mx-0">
          <van-cell v-for="rule in rules" :key="rule.id">
            <template #title>
              <span class="text-sm">「{{ rule.keyword }}」→ {{ rule.category_name }}</span>
            </template>
            <template #label>命中 {{ rule.hit_count }} 次</template>
            <template #value>
              <van-button
                size="mini"
                :type="rule.enabled ? 'primary' : 'default'"
                plain
                @click="toggleRule(rule.id, !rule.enabled)"
              >
                {{ rule.enabled ? '启用' : '关闭' }}
              </van-button>
              <van-button size="mini" type="danger" plain class="!ml-1" @click="deleteRule(rule.id)">
                删除
              </van-button>
            </template>
          </van-cell>
        </van-cell-group>
      </div>
    </div>

    <van-popup v-model:show="showForm" position="bottom" round :style="{ padding: '16px' }">
      <h3 class="font-bold mb-4">{{ formMode === 'edit' ? '编辑类目' : '新增自定义类目' }}</h3>
      <van-cell-group inset>
        <van-field v-model="catForm.name" label="名称" placeholder="类目名称" />
        <van-field v-model="catForm.icon" label="图标" placeholder="图标 emoji" />
        <van-field v-model="catForm.color" label="颜色" type="color" />
        <van-field
          v-if="formMode === 'add'"
          :model-value="parentPickerLabel"
          label="所属分组"
          is-link
          readonly
          placeholder="选择一级分组"
          @click="showParentPicker = true"
        />
      </van-cell-group>
      <div class="flex gap-2 mt-4">
        <van-button block @click="showForm = false">取消</van-button>
        <van-button block type="primary" @click="saveCategory">确认</van-button>
      </div>
    </van-popup>

    <van-popup v-model:show="showParentPicker" position="bottom" round>
      <van-picker
        :columns="parentPickerColumns"
        @confirm="onParentPicked"
        @cancel="showParentPicker = false"
      />
    </van-popup>
  </div>
</template>
