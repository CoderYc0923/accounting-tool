/**
 * Dashboard 数据 60 秒内存缓存，减少首页重复请求。
 * invalidateDashboardCache 会递增 dashboardRefreshToken，供 HomeView 等同页刷新。
 */
import { ref } from 'vue';
import { reportApi } from '@/api';

const CACHE_TTL_MS = 60_000;

let cache: { data: unknown; ts: number } | null = null;
let inflight: Promise<unknown> | null = null;

export const dashboardRefreshToken = ref(0);

export async function fetchDashboard<T>() {
  const now = Date.now();
  if (cache && now - cache.ts < CACHE_TTL_MS) {
    return cache.data as T;
  }
  if (inflight) {
    return inflight as Promise<T>;
  }
  inflight = reportApi.dashboard().then((res) => {
    cache = { data: res.data, ts: Date.now() };
    inflight = null;
    return res.data;
  });
  return inflight as Promise<T>;
}

/** 强制跳过缓存重新拉取（写操作后同页刷新） */
export async function reloadDashboard<T>() {
  cache = null;
  inflight = null;
  return fetchDashboard<T>();
}

export function invalidateDashboardCache() {
  cache = null;
  inflight = null;
  dashboardRefreshToken.value += 1;
}
