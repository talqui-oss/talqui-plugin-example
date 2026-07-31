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
          v-model="searchQuery"
          type="text"
          placeholder="Buscar sabores..."
          class="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>
    </div>

    <!-- List -->
    <div class="flex flex-col gap-0.5 p-3">
      <FlavorListItem
        v-for="flavor in filteredFlavors"
        :key="flavor.id"
        :name="flavor.name"
        :stock-status="flavor.stockStatus"
        :icon="flavor.icon"
        :icon-variant="flavor.iconVariant"
        @click="onFlavorClick(flavor)"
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
</template>

<script lang="ts">
import { defineComponent, markRaw, type Component } from 'vue';
import { IceCream, IceCreamCone, Search } from 'lucide-vue-next';
import FlavorListItem from '../components/FlavorListItem.vue';

interface Flavor {
  id: string;
  name: string;
  stockStatus: 'in-stock' | 'low-stock' | 'out-of-stock';
  icon: Component;
  iconVariant: 'primary' | 'warning' | 'neutral';
}

/**
 * @file FlavorsView.vue
 * @description Demo screen listing ice-cream flavors with a client-side search.
 * Replace the static `flavors` data with a Pinia store action that calls your Plugin
 * API with plain axios (see src/store/AGENTS.md) when wiring a real integration.
 */
export default defineComponent({
  name: 'FlavorsView',

  components: {
    IceCreamCone,
    Search,
    FlavorListItem,
  },

  data() {
    return {
      searchQuery: '',
      flavors: [
        {
          id: '1',
          name: 'Baunilha de Madagascar',
          stockStatus: 'in-stock',
          icon: markRaw(IceCream),
          iconVariant: 'primary',
        },
        {
          id: '2',
          name: 'Chocolate Belga',
          stockStatus: 'low-stock',
          icon: markRaw(IceCreamCone),
          iconVariant: 'warning',
        },
        {
          id: '3',
          name: 'Morango Premium',
          stockStatus: 'in-stock',
          icon: markRaw(IceCream),
          iconVariant: 'primary',
        },
        {
          id: '4',
          name: 'Pistache Siciliano',
          stockStatus: 'out-of-stock',
          icon: markRaw(IceCreamCone),
          iconVariant: 'neutral',
        },
      ] as Flavor[],
    };
  },

  computed: {
    filteredFlavors(): Flavor[] {
      if (!this.searchQuery.trim()) {
        return this.flavors;
      }
      const query = this.searchQuery.toLowerCase();
      return this.flavors.filter((flavor) => flavor.name.toLowerCase().includes(query));
    },
  },

  methods: {
    onFlavorClick(flavor: Flavor) {
      console.log('onFlavorClick(): flavor', flavor);
    },
  },
});
</script>
