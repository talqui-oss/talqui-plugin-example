<template>
  <div class="flex h-full flex-col bg-background">
    <!-- Header: title + search -->
    <div class="flex shrink-0 flex-col gap-3 border-b border-border p-4">
      <div class="flex items-center justify-between">
        <h1 class="m-0 text-base font-bold text-foreground">Sabores</h1>
        <IceCreamCone class="size-[22px] text-primary" />
      </div>

      <div class="relative flex items-center">
        <Search class="pointer-events-none absolute left-2.5 size-[18px] text-muted-foreground" />
        <input
          v-model="search"
          type="text"
          placeholder="Buscar sabores..."
          class="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>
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
      <div v-else class="flex flex-col gap-0.5">
        <FlavorListItem
          v-for="flavor in filteredFlavors"
          :key="flavor.flavorID"
          :flavor="flavor"
          :quantity="quantityByFlavor[flavor.flavorID] ?? 0"
          @order="onOrder"
        />

        <div
          v-if="filteredFlavors.length === 0"
          class="flex flex-col items-center justify-center gap-2 p-8 text-muted-foreground"
        >
          <Search class="size-7" />
          <p class="m-0 text-[13px] font-semibold text-muted-foreground">Nenhum sabor encontrado</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { IceCreamCone, Search } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import FlavorListItem from '../components/FlavorListItem.vue';
import { useFlavorsStore } from '@/store/flavors';
import { useStockStore } from '@/store/stock';
import { useSettingsStore } from '@/store/settings';
import { openPopup } from '@/utils/popupBridge';
import type { IFlavor } from '@/types/iceCream';

/**
 * @file FlavorsView.vue
 * @description Lists the flavor catalog fetched from the Plugin API (`/flavors/search`)
 * enriched with stock levels (`/stock/list`). Each flavor has an "order" button that
 * opens the order popup on the host via `modal:show` (see src/utils/popupBridge.ts).
 */
export default defineComponent({
  name: 'FlavorsView',

  components: {
    IceCreamCone,
    Search,
    Button,
    Spinner,
    FlavorListItem,
  },

  data() {
    return {
      search: '',
    };
  },

  computed: {
    flavorsStore() {
      return useFlavorsStore();
    },

    stockStore() {
      return useStockStore();
    },

    isLoading(): boolean {
      return this.flavorsStore.loading || this.stockStore.loading;
    },

    error(): string {
      return this.flavorsStore.error || this.stockStore.error;
    },

    quantityByFlavor(): Record<string, number> {
      return this.stockStore.quantityByFlavor;
    },

    filteredFlavors(): IFlavor[] {
      const query = this.search.trim().toLowerCase();
      const flavors = this.flavorsStore.flavors;
      if (!query) return flavors;
      return flavors.filter((flavor) => flavor.name.toLowerCase().includes(query));
    },
  },

  mounted() {
    this.load();
  },

  methods: {
    load() {
      this.flavorsStore.fetch();
      this.stockStore.fetch();
    },

    onOrder(flavor: IFlavor) {
      // Ask the host to open the order form as a popup over the conversation.
      openPopup({
        operation: 'order',
        refID: flavor.flavorID,
        title: `Pedido — ${flavor.name}`,
        widgetID: useSettingsStore().getWidgetID ?? '',
      });
    },
  },
});
</script>
