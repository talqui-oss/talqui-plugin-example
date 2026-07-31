import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    name: 'home',
    redirect: { name: 'addresses' },
  },
  {
    path: '/addresses',
    name: 'addresses',
    component: () => import('@/views/AddressesView.vue'),
  },
  {
    path: '/flavors',
    name: 'flavors',
    component: () => import('@/views/FlavorsView.vue'),
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  linkActiveClass: 't-router-link--active',
  linkExactActiveClass: 't-router-link--exact-active',
});

export default router;
