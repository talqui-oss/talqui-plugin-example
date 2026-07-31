/**
 * @file settings.ts
 * @description Pinia store holding the context the host (Talqui Web App) hands to the
 * widget through the event channel — see src/utils/pluginBridge.ts. The widget starts
 * in a loading state and becomes ready once the host has initialized it.
 */
import { defineStore } from 'pinia';
import { SettingsState } from './types/settings.types';

export const useSettingsStore = defineStore('settings', {
  state: (): SettingsState => ({
    isLoading: true,
    widgetID: undefined,
    session: undefined,
  }),
  getters: {
    getLoading: (state): boolean => state.isLoading,
    getWidgetID: (state): string | undefined => state.widgetID,
    getSession: (state): Record<string, unknown> | undefined => state.session,
  },
  actions: {
    setWidgetID(widgetID: string): void {
      this.widgetID = widgetID;
    },
    setSession(session: Record<string, unknown>): void {
      this.session = session;
    },
    setLoading(loading: boolean): void {
      this.isLoading = loading;
    },
  },
});
