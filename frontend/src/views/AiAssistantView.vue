<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { showToast, showSuccessToast } from 'vant';
import { appConfirm } from '@/composables/useAppConfirm';
import AppHeader from '@/components/AppHeader.vue';
import { aiApi } from '@/api';
import { chatStreamWithTimeout } from '@/api/aiStream';
import { createTypewriter } from '@/composables/useTypewriter';
import { formatDateTime } from '@/utils/formatDateTime';
import {
  handleActionResults,
  hasPendingConfirmation,
} from '@/composables/useActionResultsFeedback';

interface Session {
  id: string;
  title: string;
  updated_at: string;
}

interface Message {
  id: string;
  role: string;
  content: string;
}

const MESSAGE_PAGE_SIZE = 30;
const SESSION_PAGE_SIZE = 30;
const SWIPE_DELETE_WIDTH = 65;

const sessions = ref<Session[]>([]);
const sessionTotal = ref(0);
const sessionPage = ref(1);
const loadingMoreSessions = ref(false);

const messages = ref<Message[]>([]);
const messagePage = ref(1);
const messageHasMore = ref(false);
const loadingOlder = ref(false);

const activeSessionId = ref<string | null>(null);
const input = ref('');
const loading = ref(false);
const showSessions = ref(false);
const pendingPreview = ref<Record<string, unknown> | null>(null);
const showRagNotice = ref(false);
const ragNoticeDismissed = ref(false);
const chatEnd = ref<HTMLElement | null>(null);
const chatContainer = ref<HTMLElement | null>(null);
const topSentinel = ref<HTMLElement | null>(null);

let topObserver: IntersectionObserver | null = null;

function initNewSession(showNotice = false) {
  activeSessionId.value = crypto.randomUUID();
  messages.value = [];
  messagePage.value = 1;
  messageHasMore.value = false;
  pendingPreview.value = null;
  if (showNotice) showToast('已开始新对话');
}

onMounted(async () => {
  initNewSession();
  await loadSessions();
});

onUnmounted(() => {
  topObserver?.disconnect();
});

function filterMessages(data: Message[]): Message[] {
  return data.filter((m) => m.role === 'user' || m.role === 'assistant');
}

function bindTopObserver() {
  topObserver?.disconnect();
  topObserver = null;

  if (!messageHasMore.value || !topSentinel.value || !chatContainer.value) return;

  topObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        loadOlderMessages();
      }
    },
    { root: chatContainer.value, threshold: 0.01 },
  );
  topObserver.observe(topSentinel.value);
}

watch([messageHasMore, () => messages.value.length], () => {
  nextTick(() => bindTopObserver());
});

async function loadSessions(append = false) {
  const page = append ? sessionPage.value + 1 : 1;
  const { data } = await aiApi.sessions({ page, pageSize: SESSION_PAGE_SIZE });
  sessions.value = append ? [...sessions.value, ...data.data] : data.data;
  sessionPage.value = data.page;
  sessionTotal.value = data.total;
}

async function loadMoreSessions() {
  if (loadingMoreSessions.value || sessions.value.length >= sessionTotal.value) return;
  loadingMoreSessions.value = true;
  try {
    await loadSessions(true);
  } finally {
    loadingMoreSessions.value = false;
  }
}

async function selectSession(id: string) {
  activeSessionId.value = id;
  showSessions.value = false;
  messages.value = [];
  messagePage.value = 1;
  messageHasMore.value = false;

  const { data: first } = await aiApi.messages(id, { page: 1, pageSize: MESSAGE_PAGE_SIZE });
  const lastPage = Math.max(1, Math.ceil(first.total / MESSAGE_PAGE_SIZE));
  messagePage.value = lastPage;
  messageHasMore.value = lastPage > 1;

  if (lastPage === 1) {
    messages.value = filterMessages(first.data);
  } else {
    const { data: last } = await aiApi.messages(id, { page: lastPage, pageSize: MESSAGE_PAGE_SIZE });
    messages.value = filterMessages(last.data);
  }

  await scrollToBottom();
}

async function loadOlderMessages() {
  if (loadingOlder.value || !activeSessionId.value || !messageHasMore.value) return;

  loadingOlder.value = true;
  const prevPage = messagePage.value - 1;
  const container = chatContainer.value;
  const prevScrollHeight = container?.scrollHeight ?? 0;

  try {
    const { data } = await aiApi.messages(activeSessionId.value, {
      page: prevPage,
      pageSize: MESSAGE_PAGE_SIZE,
    });
    messages.value = [...filterMessages(data.data), ...messages.value];
    messagePage.value = prevPage;
    messageHasMore.value = prevPage > 1;

    await nextTick();
    if (container) {
      container.scrollTop = container.scrollHeight - prevScrollHeight;
    }
  } finally {
    loadingOlder.value = false;
  }
}

function newSession() {
  initNewSession(true);
  showSessions.value = false;
}

async function send() {
  const text = input.value.trim();
  if (!text || loading.value) return;

  if (!activeSessionId.value) {
    initNewSession();
  }

  const sessionId = activeSessionId.value!;
  messages.value.push({ id: `tmp-${Date.now()}`, role: 'user', content: text });
  input.value = '';
  loading.value = true;

  const assistantId = `tmp-a-${Date.now()}`;
  messages.value.push({ id: assistantId, role: 'assistant', content: '' });
  await scrollToBottom();

  const typewriter = createTypewriter((displayed) => {
    const msg = messages.value.find((m) => m.id === assistantId);
    if (msg) msg.content = displayed;
  });

  try {
    let streamCompleted = false;

    await chatStreamWithTimeout(
      { message: text, sessionId },
      {
        onToken: (chunk) => {
          typewriter.enqueue(chunk);
        },
        onDone: async (payload) => {
          streamCompleted = true;
          await typewriter.flush();
          const msg = messages.value.find((m) => m.id === assistantId);
          if (msg && payload.content && msg.content !== payload.content) {
            msg.content = payload.content;
          }
          if (payload.ragAvailable === false && !ragNoticeDismissed.value) {
            showRagNotice.value = true;
          }
          if (payload.actionResults) {
            handleActionResults(payload.actionResults);
            const pending = payload.actionResults.find(
              (ar) => ar.error === 'awaiting_confirmation' && ar.preview,
            );
            pendingPreview.value = pending?.preview ?? null;
            if (hasPendingConfirmation(payload.actionResults) && !pendingPreview.value) {
              showToast('请回复「确认」以执行操作');
            }
          }
        },
      },
    ).promise;

    if (streamCompleted) {
      await loadSessions();
    }
  } catch (err) {
    typewriter.reset();
    const isTimeout = err instanceof Error && err.message === '请求超时';
    messages.value = messages.value.filter((m) => m.id !== assistantId);
    showToast(
      isTimeout
        ? 'AI 响应超时，若已设置预算请到预算页确认'
        : '发送失败',
    );
  } finally {
    loading.value = false;
    await scrollToBottom();
  }
}

async function sendConfirm() {
  input.value = '确认';
  await send();
}

async function sendCancel() {
  input.value = '取消';
  pendingPreview.value = null;
  await send();
}

async function deleteSession(id: string) {
  try {
    await appConfirm({ title: '删除会话', message: '确定删除此对话？删除后无法恢复。' });
  } catch {
    return;
  }
  try {
    await aiApi.deleteSession(id);
    if (activeSessionId.value === id) initNewSession();
    await loadSessions();
    showSuccessToast('已删除');
  } catch {
    showToast('删除失败');
  }
}

async function scrollToBottom() {
  await nextTick();
  chatEnd.value?.scrollIntoView({ behavior: 'smooth' });
}

function dismissRagNotice() {
  showRagNotice.value = false;
  ragNoticeDismissed.value = true;
}
</script>

<template>
  <div class="flex flex-col h-screen-tabbar max-w-lg mx-auto bg-gray-50 dark:bg-bg-dark">
    <AppHeader title="AI 助手">
      <template #right>
        <van-icon name="bars" size="20" class="cursor-pointer" @click="showSessions = true" />
      </template>
    </AppHeader>

    <van-notice-bar
      v-if="showRagNotice"
      mode="closeable"
      left-icon="info-o"
      text="语义检索未启用，精确查账与统计仍可用"
      @close="dismissRagNotice"
    />

    <div ref="chatContainer" class="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-2">
      <div v-if="messageHasMore" ref="topSentinel" class="py-1">
        <van-button
          v-if="!loadingOlder"
          size="mini"
          block
          plain
          type="primary"
          @click="loadOlderMessages"
        >
          加载更早消息
        </van-button>
        <div v-else class="text-center py-2">
          <van-loading size="16">加载更早消息…</van-loading>
        </div>
      </div>

      <van-empty
        v-if="messages.length === 0 && !loading"
        image="search"
        description="问我任何关于记账、预算、消费分析的问题"
      >
        <p class="text-xs text-gray-400 mt-1">例如：「本月餐饮花了多少？」</p>
      </van-empty>

      <div v-for="msg in messages" :key="msg.id" class="mb-3">
        <div
          :class="[
            'max-w-[85%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap',
            msg.role === 'user'
              ? 'ml-auto bg-primary text-white rounded-br-sm'
              : 'mr-auto bg-white dark:bg-gray-800 rounded-bl-sm shadow-sm',
          ]"
        >
          {{ msg.content }}
        </div>
      </div>

      <div v-if="loading" class="flex items-center gap-2 text-gray-400 text-sm py-2">
        <van-loading size="16" />
        <span>思考中…</span>
      </div>
      <div ref="chatEnd" />
    </div>

    <div class="flex-shrink-0 px-3 py-2 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 safe-bottom">
      <div
        v-if="pendingPreview"
        class="mb-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-xs text-amber-900 dark:text-amber-100"
      >
        <p class="mb-2">
          待确认：{{ pendingPreview.transactionDate }} ¥{{ pendingPreview.amount }} ·
          {{ pendingPreview.categoryName }}
        </p>
        <div class="flex gap-2">
          <van-button size="small" type="primary" block @click="sendConfirm">确认记账</van-button>
          <van-button size="small" plain block @click="sendCancel">取消</van-button>
        </div>
      </div>
      <van-field v-model="input" placeholder="输入问题…" @keyup.enter="send">
        <template #button>
          <van-button size="small" type="primary" :loading="loading" @click="send">发送</van-button>
        </template>
      </van-field>
    </div>

    <van-popup
      v-model:show="showSessions"
      position="left"
      :style="{ width: '78%', height: '100%' }"
      safe-area-inset-top
      safe-area-inset-bottom
    >
      <div class="flex flex-col h-full safe-top safe-bottom">
        <van-nav-bar title="会话列表">
          <template #right>
            <van-button size="mini" type="primary" @click="newSession">新对话</van-button>
          </template>
        </van-nav-bar>

        <div class="flex-1 overflow-y-auto">
          <van-cell-group v-if="sessions.length > 0" inset class="overflow-hidden">
            <van-swipe-cell v-for="s in sessions" :key="s.id" :right-width="SWIPE_DELETE_WIDTH">
              <van-cell
                :title="s.title"
                :label="formatDateTime(s.updated_at)"
                is-link
                @click="selectSession(s.id)"
              />
              <template #right>
                <van-button
                  square
                  type="danger"
                  text="删除"
                  class="swipe-delete-btn !h-full"
                  :style="{ width: `${SWIPE_DELETE_WIDTH}px` }"
                  @click="deleteSession(s.id)"
                />
              </template>
            </van-swipe-cell>
          </van-cell-group>
          <van-empty v-else description="暂无会话" />
        </div>

        <div
          v-if="sessions.length < sessionTotal"
          class="p-3 text-center border-t border-gray-100 dark:border-gray-800"
        >
          <van-button size="small" block :loading="loadingMoreSessions" @click="loadMoreSessions">
            加载更多
          </van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>
