import { createApp, h } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';

/**
 * Global styles: Tailwind CSS v4 + shadcn-vue design tokens.
 */
import './assets/index.css';

/**
 * Entry point.
 *
 * The app mounts immediately. The channel to the Talqui Web App (the parent window)
 * is opened from `App.vue` right after render — see `App.vue` and
 * `src/utils/pluginBridge.ts` for the widget ⇄ host dialogue.
 */
const app = createApp({
  render: () => h(App),
});

// Pinia — state management. https://pinia.vuejs.org/
app.use(createPinia());

// Vue Router. https://router.vuejs.org/
app.use(router);

app.mount('#app');

/**
 * DEV ONLY: when you run `pnpm dev` and open the widget directly in a browser, there
 * is no host to talk to. This simulates the parent side of the dialogue so the widget
 * initializes. Stripped from production builds by the DEV guard.
 */
if (import.meta.env.DEV) {
  import('./dev/mockParent').then(({ mockParentHandshake }) => mockParentHandshake());
}
