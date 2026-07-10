import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { authApi } from '@/api';

export interface UserProfile {
  id: string;
  username: string;
  nickname: string;
  avatar: string;
  currency: string;
  monthly_budget: number;
  theme: string;
  privacy_lock_enabled: number;
  ai_model_primary: string;
}

export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem('token') || '');
  const profile = ref<UserProfile | null>(null);
  const locked = ref(false);

  const isLoggedIn = computed(() => !!token.value);

  function setToken(t: string) {
    token.value = t;
    localStorage.setItem('token', t);
  }

  function logout() {
    token.value = '';
    profile.value = null;
    localStorage.removeItem('token');
  }

  function applyProfile(data: UserProfile) {
    profile.value = data;
    if (data.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    locked.value = !!data.privacy_lock_enabled;
  }

  function setProfile(data: UserProfile) {
    applyProfile(data);
  }

  async function fetchProfile() {
    const { data } = await authApi.getProfile();
    applyProfile(data);
    return data;
  }

  async function updateProfile(updates: Partial<UserProfile>) {
    await authApi.updateProfile(updates);
    await fetchProfile();
  }

  async function toggleTheme() {
    const newTheme = profile.value?.theme === 'dark' ? 'light' : 'dark';
    await updateProfile({ theme: newTheme } as Partial<UserProfile>);
  }

  return {
    token,
    profile,
    locked,
    isLoggedIn,
    setToken,
    setProfile,
    logout,
    fetchProfile,
    updateProfile,
    toggleTheme,
  };
});

export const useThemeStore = defineStore('theme', () => {
  const isDark = computed(() => document.documentElement.classList.contains('dark'));
  return { isDark };
});
