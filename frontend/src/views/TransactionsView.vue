<script setup lang="ts">

import { ref, onMounted } from 'vue';

import { appConfirm } from '@/composables/useAppConfirm';
import { showToast } from 'vant';

import AppHeader from '@/components/AppHeader.vue';

import { formatDateOnly } from '@/utils/formatDateTime';
import { transactionApi } from '@/api';



interface Transaction {

  id: string;

  amount: number;

  type: string;

  note: string;

  transaction_date: string;

  category_name: string;

  category_icon: string;

  category_color: string;

  scope: string;

}



const list = ref<Transaction[]>([]);

const loading = ref(true);

const keyword = ref('');

const filterType = ref('');

const page = ref(1);

const pageSize = ref(20);

const SWIPE_DELETE_WIDTH = 65;

const total = ref(0);

onMounted(load);



async function load() {

  loading.value = true;

  try {

    const params: Record<string, string | number> = {

      page: page.value,

      pageSize: pageSize.value,

    };

    if (keyword.value) params.keyword = keyword.value;

    if (filterType.value) params.type = filterType.value;

    const { data } = await transactionApi.list(params);

    list.value = data.data;

    total.value = data.total;

    page.value = data.page;

  } finally {

    loading.value = false;

  }

}



function onPageChange(p: number) {

  page.value = p;

  load();

}



async function remove(id: string) {

  try {

    await appConfirm({ title: '确认删除', message: '确定删除此账单？' });

    await transactionApi.delete(id);

    showToast('已删除');

    await load();

  } catch {

    /* cancelled or error */

  }

}

</script>



<template>

  <div class="flex flex-col h-screen-tabbar max-w-lg mx-auto bg-gray-50 dark:bg-bg-dark">

    <AppHeader title="账单明细" class="flex-shrink-0" />



    <div class="flex-shrink-0 px-4 pt-2">

      <van-search

        v-model="keyword"

        placeholder="搜索备注..."

        show-action

        @search="() => { page = 1; load(); }"

        @clear="() => { page = 1; load(); }"

      >

        <template #action>

          <div @click="() => { page = 1; load(); }">搜索</div>

        </template>

      </van-search>



      <van-tabs v-model:active="filterType" shrink class="mb-2" @change="() => { page = 1; load(); }">

        <van-tab title="全部" name="" />

        <van-tab title="支出" name="expense" />

        <van-tab title="收入" name="income" />

      </van-tabs>

    </div>



    <div class="flex-1 min-h-0 overflow-y-auto px-4">

      <div v-if="loading" class="flex justify-center py-16">

        <van-loading type="spinner" color="#36B37E">加载中...</van-loading>

      </div>

      <van-empty v-else-if="list.length === 0" description="暂无账单" />



      <van-cell-group v-else inset class="!mx-0 overflow-hidden">

        <van-swipe-cell v-for="item in list" :key="item.id" :right-width="SWIPE_DELETE_WIDTH">

          <van-cell>

            <template #icon>

              <div

                class="w-10 h-10 rounded-full flex items-center justify-center text-lg mr-3 shrink-0"

                :style="{ backgroundColor: item.category_color + '20' }"

              >{{ item.category_icon }}</div>

            </template>

            <template #title>

              <div class="flex justify-between items-center">

                <span class="font-medium truncate">{{ item.note || item.category_name }}</span>

                <span

                  class="font-bold shrink-0 ml-2"

                  :class="item.type === 'income' ? 'text-income' : 'text-expense dark:text-gray-100'"

                >

                  {{ item.type === 'income' ? '+' : '-' }}¥{{ Number(item.amount).toFixed(2) }}

                </span>

              </div>

            </template>

            <template #label>

              <span>{{ item.category_name }} · {{ formatDateOnly(item.transaction_date) }}</span>

              <van-tag v-if="item.scope === 'family'" type="primary" size="medium" class="ml-2">家庭</van-tag>

            </template>

          </van-cell>

          <template #right>

            <van-button
              square
              type="danger"
              text="删除"
              class="swipe-delete-btn !h-full"
              :style="{ width: `${SWIPE_DELETE_WIDTH}px` }"
              @click="remove(item.id)"
            />

          </template>

        </van-swipe-cell>

      </van-cell-group>

    </div>



    <div v-if="!loading && total > pageSize" class="flex-shrink-0 px-4 py-2">

      <van-pagination

        v-model="page"

        :total-items="total"

        :items-per-page="pageSize"

        @change="onPageChange"

      />

    </div>

  </div>

</template>
