<template>
  <div class="flex h-full flex-col bg-background text-foreground">
    <!-- Loading state -->
    <div v-if="isLoading" class="flex h-full w-full items-center justify-center">
      <Spinner class="size-8" />
    </div>

    <!-- App shell -->
    <div v-else class="flex h-full flex-col overflow-hidden">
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
import { IceCream, MapPin } from 'lucide-vue-next';
import { useSettingsStore } from './store/settings';
import { Spinner } from '@/components/ui/spinner';
import { listenToParent, emitWidgetHeight, emitAcquireSession } from '@/utils/pluginBridge';

/**
 * @file App.vue
 * @description Root widget shell: renders the routed view plus the bottom navigation.
 *
 * On mount it opens the event channel with the Talqui Web App and runs the boot
 * dialogue (see src/utils/pluginBridge.ts):
 *   1. the host sends `widget:init` (our instance id) — we then reveal the UI,
 *      report our height, and ASK "which conversation is open?" (`widget:acquire-session`);
 *   2. the host ANSWERS with `widget:session`, which we store for API calls.
 */
export default defineComponent({
  name: 'App',

  components: {
    Spinner,
  },

  data() {
    return {
      // Cleanup handle for the parent-message listener (non-reactive by nature).
      stopListening: null as null | (() => void),
      // markRaw: icon components are static, keep them out of Vue's reactivity system.
      tabs: [
        { to: '/flavors', label: 'Sabores', icon: markRaw(IceCream) },
        { to: '/addresses', label: 'Locais', icon: markRaw(MapPin) },
      ],
    };
  },

  computed: {
    ...mapState(useSettingsStore, ['getLoading']),

    isLoading(): boolean {
      return this.getLoading;
    },
  },

  mounted() {
    // Open the channel and answer/ask across it.
    this.stopListening = listenToParent({
      // The host tells us who we are.
      'widget:init': ({ widgetID = '', data }) => {
        this.setWidgetID(widgetID);
        // We now have our identity → reveal the UI.
        this.setLoading(false);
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
    ...mapActions(useSettingsStore, ['setWidgetID', 'setSession', 'setLoading']),
  },
});
</script>
