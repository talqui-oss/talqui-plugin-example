<template>
  <!-- Popup mode: a standalone modal iframe (e.g. /popup/order). No shell, no dialogue. -->
  <div v-if="isPopup" class="h-full bg-background text-foreground">
    <router-view />
  </div>

  <!-- Sidebar mode: the embedded widget shell. -->
  <div v-else class="flex h-full flex-col bg-background text-foreground">
    <!-- Loading state -->
    <div v-if="isLoading" class="flex h-full w-full items-center justify-center">
      <Spinner class="size-8" />
    </div>

    <!-- App shell -->
    <div v-else class="flex h-full flex-col overflow-hidden">
      <!-- Operator the Plugin API resolved from the p-token (proof the call is authenticated) -->
      <div v-if="operatorEmail" class="shrink-0 truncate border-b border-border px-3 py-1 text-xs text-muted-foreground">
        Operador: {{ operatorEmail }}
      </div>

      <!-- Routed view -->
      <div class="relative flex-1 overflow-y-auto">
        <router-view />
      </div>

      <!-- Bottom navigation tabs -->
      <nav class="grid shrink-0 grid-cols-2 border-t border-border bg-card px-1 py-2">
        <router-link v-for="tab in tabs" :key="tab.to" :to="tab.to" custom v-slot="{ href, navigate, isActive }">
          <a
            :href="href"
            :class="[
              'flex flex-col items-center gap-1 py-1 text-xs no-underline transition-colors',
              isActive ? 'font-semibold text-primary' : 'text-muted-foreground hover:text-foreground',
            ]"
            @click="navigate"
          >
            <component :is="tab.icon" class="size-5" />
            <span>{{ tab.label }}</span>
          </a>
        </router-link>
      </nav>
    </div>
  </div>
</template>

<script lang="ts">
import { mapActions, mapState } from 'pinia';
import { defineComponent, markRaw } from 'vue';
import { Boxes, IceCream } from 'lucide-vue-next';
import { useSettingsStore } from './store/settings';
import { Spinner } from '@/components/ui/spinner';
import { listenToParent, emitWidgetHeight, emitAcquireSession } from '@/utils/pluginBridge';

/**
 * @file App.vue
 * @description Root component. It serves two kinds of frames:
 *
 * • Sidebar mode (default) — the embedded widget shell (routed view + bottom nav).
 *   On mount it opens the event channel with the Talqui Web App and runs the boot
 *   dialogue (see src/utils/pluginBridge.ts): `widget:init` reveals the UI and asks
 *   `widget:acquire-session`; the host replies `widget:session`, which we store.
 *
 * • Popup mode (`/popup/...`) — a separate modal iframe the host opens via `modal:show`.
 *   It has no shell and does NOT run the dialogue; it reads its context from URL query
 *   params instead (see src/utils/popupBridge.ts).
 */
export default defineComponent({
  name: 'App',

  components: {
    Spinner,
  },

  data() {
    return {
      // Popup frames render bare (no nav, no dialogue). Fixed for the frame's lifetime.
      isPopup: window.location.pathname.startsWith(`${import.meta.env.BASE_URL}popup`),
      // Cleanup handle for the parent-message listener (non-reactive by nature).
      stopListening: null as null | (() => void),
      // markRaw: icon components are static, keep them out of Vue's reactivity system.
      tabs: [
        { to: '/flavors', label: 'Sabores', icon: markRaw(IceCream) },
        { to: '/stock', label: 'Estoque', icon: markRaw(Boxes) },
      ],
    };
  },

  computed: {
    ...mapState(useSettingsStore, ['getLoading', 'operatorEmail']),

    isLoading(): boolean {
      return this.getLoading;
    },
  },

  mounted() {
    // Popups don't take part in the sidebar dialogue.
    if (this.isPopup) return;

    // Open the channel and answer/ask across it.
    this.stopListening = listenToParent({
      // The host tells us who we are.
      'widget:init': ({ widgetID = '', data }) => {
        this.setWidgetID(widgetID);
        // We now have our identity → reveal the UI.
        this.setLoading(false);
        // Ask the Plugin API who we are talking as.
        this.fetchOperator();
        // Tell the host how tall to render us.
        emitWidgetHeight(widgetID, 550);
        // Ask the host which conversation is open right now.
        emitAcquireSession(widgetID, (data.sessionID as string) ?? '');
      },
      // The host answers our question with the current session.
      'widget:session': ({ data }) => {
        this.setSession(data);
      },
    });
  },

  beforeUnmount() {
    // Always close the channel we opened.
    this.stopListening?.();
  },

  methods: {
    ...mapActions(useSettingsStore, ['setWidgetID', 'setSession', 'setLoading', 'fetchOperator']),
  },
});
</script>
