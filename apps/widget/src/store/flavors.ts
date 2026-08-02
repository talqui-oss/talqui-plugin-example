/**
 * @file flavors.ts
 * @description Flavors catalog, fetched from the Plugin API with plain axios.
 * Demonstrates the "axios directly in a Pinia store" pattern (see src/store/AGENTS.md):
 * no HTTP client abstraction, the token comes from the settings store.
 */
import axios from 'axios';
import { defineStore } from 'pinia';
import { useSettingsStore } from './settings';
import type { IFlavor } from '@/types/iceCream';

const API_ADDRESS = import.meta.env.VITE_PLUGIN_API_ADDRESS;

export const useFlavorsStore = defineStore('flavors', {
  state: () => ({
    flavors: [] as IFlavor[],
    loading: false,
    error: '',
  }),

  getters: {
    /** Look up a flavor by id (used by the Stock view to show names). */
    byID:
      (state) =>
      (flavorID: string): IFlavor | undefined =>
        state.flavors.find((flavor) => flavor.flavorID === flavorID),
  },

  actions: {
    async fetch(): Promise<void> {
      const settings = useSettingsStore();
      this.loading = true;
      this.error = '';
      try {
        // An empty `value` matches every flavor (the API does a substring search).
        const { data } = await axios.post<{ flavors: IFlavor[] }>(
          `${API_ADDRESS}/flavors/search`,
          { field: 'name', value: '' },
          { headers: { Authorization: `Bearer ${settings.session?.token ?? ''}` } }
        );
        this.flavors = data.flavors;
      } catch (err) {
        this.error = 'Não foi possível carregar os sabores.';
        console.error('flavors.fetch()', err);
      } finally {
        this.loading = false;
      }
    },
  },
});
