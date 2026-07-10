import axios from 'axios';
import { encryptPassword } from '@/utils/passwordCrypto';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

async function withEncryptedPassword<T extends { password?: string }>(
  data: T
): Promise<Omit<T, 'password'> & { encryptedPassword: string }> {
  if (!data.password) {
    throw new Error('密码不能为空');
  }
  const encryptedPassword = await encryptPassword(data.password);
  const { password: _removed, ...rest } = data;
  return { ...rest, encryptedPassword };
}

export default api;

export const authApi = {
  getPublicKey: () => api.get('/auth/public-key'),
  login: async (data: { username: string; password: string }) => {
    const { encryptedPassword } = await withEncryptedPassword(data);
    return api.post('/auth/login', { username: data.username, encryptedPassword });
  },
  register: async (data: { username: string; password: string; nickname?: string }) => {
    const { encryptedPassword, ...rest } = await withEncryptedPassword(data);
    return api.post('/auth/register', { ...rest, encryptedPassword });
  },
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data: Record<string, unknown>) => api.put('/auth/profile', data),
  setPrivacyLock: async (data: { password?: string; enabled: boolean }) => {
    if (data.enabled && data.password) {
      const { encryptedPassword } = await withEncryptedPassword({ password: data.password });
      return api.post('/auth/privacy-lock', { enabled: true, encryptedPassword });
    }
    return api.post('/auth/privacy-lock', { enabled: data.enabled });
  },
  verifyLock: async (password: string) => {
    const { encryptedPassword } = await withEncryptedPassword({ password });
    return api.post('/auth/verify-lock', { encryptedPassword });
  },
};

export const transactionApi = {
  parse: (text: string) => api.post('/transactions/parse', { text }),
  list: (params?: Record<string, string | number>) => api.get('/transactions', { params }),
  create: (data: Record<string, unknown>) => api.post('/transactions', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/transactions/${id}`, data),
  delete: (id: string) => api.delete(`/transactions/${id}`),
  restore: (id: string) => api.post(`/transactions/${id}/restore`),
};

export const categoryApi = {
  list: () => api.get('/categories'),
  create: (data: Record<string, unknown>) => api.post('/categories', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/categories/${id}`, data),
  delete: (id: string) => api.delete(`/categories/${id}`),
  learningRules: () => api.get('/categories/learning-rules'),
  toggleRule: (id: string, enabled: boolean) =>
    api.put(`/categories/learning-rules/${id}`, { enabled }),
  deleteRule: (id: string) => api.delete(`/categories/learning-rules/${id}`),
};

export const budgetApi = {
  get: (month?: string) => api.get('/budgets', { params: { month } }),
  setTotal: (amount: number) => api.post('/budgets/total', { amount }),
  setCategory: (categoryId: string, amount: number) =>
    api.post('/budgets/category', { categoryId, amount }),
  reset: () => api.post('/budgets/reset'),
};

export const familyApi = {
  my: () => api.get('/families/my'),
  create: (data: { name?: string; monthlyBudget?: number }) => api.post('/families', data),
  update: (id: string, data: { name: string }) => api.patch(`/families/${id}`, data),
  join: (inviteCode: string) => api.post('/families/join', { inviteCode }),
  members: (id: string) => api.get(`/families/${id}/members`),
  removeMember: (familyId: string, userId: string) =>
    api.delete(`/families/${familyId}/members/${userId}`),
  stats: (id: string) => api.get(`/families/${id}/stats`),
};

export const reportApi = {
  dashboard: () => api.get('/reports/dashboard'),
  charts: (period?: string) => api.get('/reports/charts', { params: { period } }),
  aiReport: (period?: string) =>
    api.get('/reports/ai-report', { params: { period }, timeout: 45000 }),
  risk: () => api.get('/reports/risk'),
  backup: () => api.post('/reports/backup'),
  backups: () => api.get('/reports/backups'),
};

export interface PaginatedResponse<T> {
  total: number;
  page: number;
  pageSize: number;
  data: T[];
}

export interface ByokProviderStatus {
  configured: boolean;
  keyHint: string | null;
  updatedAt: string | null;
  guideUrl: string;
  guideSteps: string[];
}

export interface AiCredentialsStatus {
  primaryModel: string;
  providers: Record<string, ByokProviderStatus>;
}

export type { ActionResult, ActionType } from '@/composables/useActionResultsFeedback';

export interface ChatResponse {
  reply: string;
  sessionId: string;
  ragAvailable?: boolean;
  modelUsed?: string;
  usedFallback?: boolean;
  actionResults?: import('@/composables/useActionResultsFeedback').ActionResult[];
  transactionCreated?: {
    id: string;
    amount: number;
    categoryName: string;
    transactionDate: string;
    type: 'expense' | 'income';
  };
}

export const aiApi = {
  chat: (data: { message: string; sessionId?: string; stream?: boolean }) =>
    api.post<ChatResponse>('/ai/chat', data, { timeout: 45000 }),
  quickChat: (data: { message: string; contextType?: string }) =>
    api.post<ChatResponse>('/ai/chat/quick', data, { timeout: 45000 }),
  sessions: (params?: { page?: number; pageSize?: number }) =>
    api.get<PaginatedResponse<{ id: string; title: string; context_type: string; created_at: string; updated_at: string }>>(
      '/ai/chat/sessions',
      { params },
    ),
  messages: (sessionId: string, params?: { page?: number; pageSize?: number }) =>
    api.get<PaginatedResponse<{ id: string; role: string; content: string; created_at: string }>>(
      `/ai/chat/sessions/${sessionId}/messages`,
      { params },
    ),
  deleteSession: (sessionId: string) => api.delete(`/ai/chat/sessions/${sessionId}`),
  credentialsStatus: () => api.get<AiCredentialsStatus>('/ai/credentials/status'),
  saveDeepseekKey: (apiKey: string) => api.put('/ai/credentials/deepseek', { apiKey }),
  clearDeepseekKey: () => api.delete('/ai/credentials/deepseek'),
  budgetSuggestions: () => api.post('/ai/budget-suggestions'),
  applyBudgetSuggestions: (data: {
    totalAmount?: number;
    categories?: { categoryName: string; amount: number }[];
  }) => api.post('/ai/budget-suggestions/apply', data),
  reindex: () => api.post('/ai/reindex'),
};
