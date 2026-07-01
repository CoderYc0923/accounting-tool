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
        { path: '', name: 'Home', component: () => import('@/views/HomeView.vue') },
        { path: 'add', name: 'Add', component: () => import('@/views/AddTransactionView.vue') },
        { path: 'categories', name: 'Categories', component: () => import('@/views/CategoriesView.vue') },
        { path: 'budget', name: 'Budget', component: () => import('@/views/BudgetView.vue') },
        { path: 'transactions', name: 'Transactions', component: () => import('@/views/TransactionsView.vue') },
        { path: 'charts', name: 'Charts', component: () => import('@/views/ChartsView.vue') },
        { path: 'report', name: 'Report', component: () => import('@/views/ReportView.vue') },
        { path: 'family', name: 'Family', component: () => import('@/views/FamilyView.vue') },
        { path: 'profile', name: 'Profile', component: () => import('@/views/ProfileView.vue') },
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
