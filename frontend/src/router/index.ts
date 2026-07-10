import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/LoginView.vue'),
      meta: { guest: true },
    },
    {
      path: '/',
      component: () => import('@/layouts/MainLayout.vue'),
      meta: { auth: true },
      children: [
        { path: '', name: 'Home', component: () => import('@/views/HomeView.vue'), meta: { tab: '/' } },
        { path: 'add', name: 'Add', component: () => import('@/views/AddTransactionView.vue'), meta: { tab: '/add' } },
        {
          path: 'categories',
          name: 'Categories',
          component: () => import('@/views/CategoriesView.vue'),
          meta: { tab: '/profile', back: '/profile' },
        },
        {
          path: 'budget',
          name: 'Budget',
          component: () => import('@/views/BudgetView.vue'),
          meta: { tab: '/profile', back: '/profile' },
        },
        {
          path: 'transactions',
          name: 'Transactions',
          component: () => import('@/views/TransactionsView.vue'),
          meta: { tab: '/transactions' },
        },
        {
          path: 'charts',
          name: 'Charts',
          component: () => import('@/views/ChartsView.vue'),
          meta: { tab: '/', back: '/' },
        },
        {
          path: 'ai',
          name: 'AiAssistant',
          component: () => import('@/views/AiAssistantView.vue'),
          meta: { tab: '/ai' },
        },
        {
          path: 'report',
          name: 'Report',
          component: () => import('@/views/ReportView.vue'),
          meta: { tab: '/', back: '/' },
        },
        {
          path: 'family',
          name: 'Family',
          component: () => import('@/views/FamilyView.vue'),
          meta: { tab: '/profile', back: '/profile' },
        },
        {
          path: 'profile',
          name: 'Profile',
          component: () => import('@/views/ProfileView.vue'),
          meta: { tab: '/profile' },
        },
        {
          path: 'profile/ai-settings',
          name: 'AiSettings',
          component: () => import('@/views/AiSettingsView.vue'),
          meta: { tab: '/profile', back: '/profile' },
        },
      ],
    },
  ],
});

router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem('token');
  if (to.meta.auth && !token) {
    next('/login');
  } else if (to.meta.guest && token) {
    next('/');
  } else {
    next();
  }
});

export default router;
