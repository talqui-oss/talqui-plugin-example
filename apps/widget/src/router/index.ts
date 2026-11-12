import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    name: 'home',
    redirect: { name: 'flavors' },
  },
  {
    path: '/flavors',
    name: 'flavors',
    component: () => import('@/views/FlavorsView.vue'),
  },
  {
    path: '/stock',
    name: 'stock',
    component: () => import('@/views/StockView.vue'),
  },
  /**
   * Popup route — opened by the host in a SEPARATE modal iframe via `modal:show`
   * (see src/utils/popupBridge.ts). It is not part of the sidebar navigation and
   * receives its context (token, widgetID, ...) from URL query params the host
   * appends. `flavorID` is a path segment we control.
   */
  {
    path: '/popup/order/:flavorID?',
    name: 'popup-order',
    component: () => import('@/views/PopupOrderView.vue'),
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  linkActiveClass: 't-router-link--active',
  linkExactActiveClass: 't-router-link--exact-active',
});

export default router;
