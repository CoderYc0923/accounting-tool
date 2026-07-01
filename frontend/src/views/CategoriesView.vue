<script setup lang="ts">
import { ref, onMounted } from 'vue';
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
const tab = ref<'list' | 'rules'>('list');
const showAdd = ref(false);
const newCat = ref({ name: '', icon: '📦', color: '#36B37E', type: 'expense' });

onMounted(load);

async function load() {
  const [catRes, ruleRes] = await Promise.all([categoryApi.list(), categoryApi.learningRules()]);
  categories.value = catRes.data;
  rules.value = ruleRes.data;
}

const parentCategories = () => categories.value.filter((c) => !c.parent_id);
const childrenOf = (parentId: string) => categories.value.filter((c) => c.parent_id === parentId);

async function addCategory() {
  if (!newCat.value.name) return;
  await categoryApi.create(newCat.value);
  showAdd.value = false;
  newCat.value = { name: '', icon: '📦', color: '#36B37E', type: 'expense' };
  await load();
}

async function deleteCategory(id: string) {
  if (!confirm('确定删除此类目？')) return;
  await categoryApi.delete(id);
  await load();
}

async function toggleRule(id: string, enabled: boolean) {
  await categoryApi.toggleRule(id, enabled);
  await load();
}

async function deleteRule(id: string) {
  await categoryApi.deleteRule(id);
  await load();
}
</script>

<template>
  <div>
    <AppHeader title="类目管理">
      <template #right>
        <button class="text-primary text-sm" @click="showAdd = true">+ 新增</button>
      </template>
    </AppHeader>
    <div class="page-container !pt-2">
      <div class="flex mb-4 bg-gray-100 dark:bg-gray-800 rounded-btn p-1">
        <button
          class="flex-1 py-2 rounded-btn text-sm font-medium"
          :class="tab === 'list' ? 'bg-white dark:bg-gray-700 shadow-sm' : ''"
          @click="tab = 'list'"
        >类目列表</button>
        <button
          class="flex-1 py-2 rounded-btn text-sm font-medium"
          :class="tab === 'rules' ? 'bg-white dark:bg-gray-700 shadow-sm' : ''"
          @click="tab = 'rules'"
        >AI学习规则</button>
      </div>

      <div v-if="tab === 'list'" class="space-y-4">
        <div v-for="parent in parentCategories()" :key="parent.id" class="card">
          <div class="flex items-center gap-2 mb-3">
            <span class="text-xl">{{ parent.icon }}</span>
            <span class="font-bold">{{ parent.name }}</span>
            <span v-if="parent.is_system" class="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded text-gray-400">系统</span>
          </div>
          <div class="flex flex-wrap gap-2">
            <div
              v-for="child in childrenOf(parent.id)"
              :key="child.id"
              class="flex items-center gap-1 px-3 py-1.5 rounded-full text-sm"
              :style="{ backgroundColor: child.color + '15', color: child.color }"
            >
              {{ child.name }}
              <button
                v-if="!child.is_system"
                class="ml-1 opacity-50 hover:opacity-100"
                @click="deleteCategory(child.id)"
              >×</button>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="space-y-3">
        <div v-if="rules.length === 0" class="text-center py-10 text-gray-400 text-sm">
          暂无学习规则，修改账单分类后 AI 会自动学习
        </div>
        <div v-for="rule in rules" :key="rule.id" class="card flex items-center justify-between">
          <div>
            <p class="font-medium text-sm">「{{ rule.keyword }}」→ {{ rule.category_name }}</p>
            <p class="text-xs text-gray-400 mt-0.5">命中 {{ rule.hit_count }} 次</p>
          </div>
          <div class="flex items-center gap-2">
            <button
              class="text-xs px-2 py-1 rounded-btn"
              :class="rule.enabled ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-400'"
              @click="toggleRule(rule.id, !rule.enabled)"
            >{{ rule.enabled ? '启用' : '关闭' }}</button>
            <button class="text-danger text-xs" @click="deleteRule(rule.id)">删除</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 新增弹窗 -->
    <div v-if="showAdd" class="fixed inset-0 bg-black/40 z-50 flex items-end" @click.self="showAdd = false">
      <div class="bg-white dark:bg-gray-900 w-full max-w-lg mx-auto rounded-t-2xl p-6 safe-bottom">
        <h3 class="font-bold mb-4">新增自定义类目</h3>
        <div class="space-y-3">
          <input v-model="newCat.name" class="input-field" placeholder="类目名称" />
          <input v-model="newCat.icon" class="input-field" placeholder="图标 emoji" />
          <input v-model="newCat.color" type="color" class="input-field h-12" />
          <div class="flex gap-2">
            <button class="btn-outline flex-1" @click="showAdd = false">取消</button>
            <button class="btn-primary flex-1" @click="addCategory">确认</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
