<template>
  <div class="flex h-full flex-col bg-background">
    <!-- Header -->
    <div class="flex shrink-0 items-center justify-between border-b border-border p-4">
      <h1 class="m-0 text-base font-bold text-foreground">Estoque</h1>
      <Boxes class="size-[22px] text-primary" />
    </div>

    <!-- Body -->
    <div class="flex-1 overflow-y-auto p-3">
      <!-- Loading -->
      <div v-if="isLoading" class="flex h-full items-center justify-center">
        <Spinner class="size-7" />
      </div>

      <!-- Error -->
      <div v-else-if="error" class="flex flex-col items-center justify-center gap-2 p-8 text-center">
        <p class="m-0 text-[13px] font-semibold text-red-600">{{ error }}</p>
        <Button variant="outline" size="sm" @click="load">Tentar novamente</Button>
      </div>

      <!-- List -->
      <div v-else class="flex flex-col gap-2">
        <div
          v-for="item in items"
          :key="item.stockItemID"
          class="flex flex-col gap-1 rounded-xl border border-border bg-card p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <h3 class="m-0 text-sm font-semibold text-foreground">{{ flavorName(item.flavorID) }}</h3>
            <span
              class="rounded-full px-2 py-0.5 text-[11px] font-bold"
              :class="item.quantity > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'"
            >
              {{ item.quantity }} {{ item.unit }}
            </span>
          </div>
          <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span v-if="item.batchNumber">Lote {{ item.batchNumber }}</span>
            <span v-if="item.expiresAt">Validade {{ formatDate(item.expiresAt) }}</span>
          </div>
        </div>

        <div v-if="items.length === 0" class="flex flex-col items-center justify-center gap-2 p-8 text-muted-foreground">
          <Boxes class="size-7" />
          <p class="m-0 text-[13px] font-semibold text-muted-foreground">Estoque vazio</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { Boxes } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useStockStore } from '@/store/stock';
import { useFlavorsStore } from '@/store/flavors';
import { formatDate } from '@/utils/formatters';
import type { IStockItem } from '@/types/iceCream';

/**
 * @file StockView.vue
 * @description Lists stock batches from the Plugin API (`/stock/list`), resolving each
 * item's flavor name from the flavors catalog (`/flavors/search`).
 */
export default defineComponent({
  name: 'StockView',

  components: {
    Boxes,
    Button,
    Spinner,
  },

  computed: {
    stockStore() {
      return useStockStore();
    },

    flavorsStore() {
      return useFlavorsStore();
    },

    isLoading(): boolean {
      return this.stockStore.loading || this.flavorsStore.loading;
    },

    error(): string {
      return this.stockStore.error || this.flavorsStore.error;
    },

    items(): IStockItem[] {
      return this.stockStore.items;
    },
  },

  mounted() {
    this.load();
  },

  methods: {
    formatDate,

    load() {
      this.stockStore.fetch();
      this.flavorsStore.fetch();
    },

    flavorName(flavorID: string): string {
      return this.flavorsStore.byID(flavorID)?.name ?? flavorID;
    },
  },
});
</script>
