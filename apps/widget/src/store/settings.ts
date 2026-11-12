/**
 * @file settings.ts
 * @description Pinia store holding the context the host (Talqui Web App) hands to the
 * widget through the event channel — see src/utils/pluginBridge.ts. The widget starts
 * in a loading state and becomes ready once the host has initialized it.
 */
import axios from 'axios';
import { defineStore } from 'pinia';
import { SettingsState } from './types/settings.types';

const API_ADDRESS = import.meta.env.VITE_PLUGIN_API_ADDRESS;

/**
 * The host opens the widget iframe as `<widget url>?tenantID=&sessionID=&widgetID=&p-token=`.
 * Read at module load, before the router's first navigation rewrites the URL.
 */
const P_TOKEN = new URLSearchParams(window.location.search).get('p-token') ?? '';

export const useSettingsStore = defineStore('settings', {
  state: (): SettingsState => ({
    isLoading: true,
    widgetID: undefined,
    session: undefined,
    token: P_TOKEN,
    operatorEmail: '',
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
    /** The Plugin API validates the token with Talqui and answers who the operator is. */
    async fetchOperator(): Promise<void> {
      try {
        const { data } = await axios.get<{ operator: { operatorEmail?: string } | null }>(`${API_ADDRESS}/me`, {
          headers: { Authorization: `Bearer ${this.token}` },
        });
        this.operatorEmail = data.operator?.operatorEmail ?? '';
      } catch {
        this.operatorEmail = '';
      }
    },
  },
});
