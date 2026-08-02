/**
 * @file stock.ts
 * @description Stock levels, fetched from the Plugin API with plain axios.
 * Same pattern as the flavors store — token from settings, no client abstraction.
 */
import axios from 'axios';
import { defineStore } from 'pinia';
import { useSettingsStore } from './settings';
import type { IStockItem } from '@/types/iceCream';

const API_ADDRESS = import.meta.env.VITE_PLUGIN_API_ADDRESS;

export const useStockStore = defineStore('stock', {
  state: () => ({
    items: [] as IStockItem[],
    loading: false,
    error: '',
  }),

  getters: {
    /** Total quantity in stock per flavor id (summed across batches). */
    quantityByFlavor: (state): Record<string, number> => {
      const totals: Record<string, number> = {};
      for (const item of state.items) {
        totals[item.flavorID] = (totals[item.flavorID] ?? 0) + item.quantity;
      }
      return totals;
    },
  },

  actions: {
    async fetch(): Promise<void> {
      const settings = useSettingsStore();
      this.loading = true;
      this.error = '';
      try {
        const { data } = await axios.post<{ stockItems: IStockItem[] }>(
          `${API_ADDRESS}/stock/list`,
          {},
          { headers: { Authorization: `Bearer ${settings.session?.token ?? ''}` } }
        );
        this.items = data.stockItems;
      } catch (err) {
        this.error = 'Não foi possível carregar o estoque.';
        console.error('stock.fetch()', err);
      } finally {
        this.loading = false;
      }
    },
  },
});
