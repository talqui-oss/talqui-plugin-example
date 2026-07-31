<template>
  <div class="flex h-full flex-col bg-background">
    <!-- Header: title + count + search -->
    <div class="flex shrink-0 flex-col gap-3 border-b border-border p-4">
      <div class="flex items-center justify-between">
        <h1 class="m-0 text-base font-bold text-foreground">Locais</h1>
        <span class="text-xs font-medium text-muted-foreground">{{ locations.length }} lojas</span>
      </div>

      <div class="relative flex items-center">
        <Search class="pointer-events-none absolute left-2.5 size-[18px] text-muted-foreground" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Buscar locais..."
          class="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>
    </div>

    <!-- List -->
    <div class="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
      <LocationCard
        v-for="location in filteredLocations"
        :key="location.id"
        :title="location.title"
        :address="location.address"
        :status="location.status"
        :schedule="location.schedule"
        @click="onLocationClick(location)"
      />

      <div
        v-if="filteredLocations.length === 0"
        class="flex flex-col items-center justify-center gap-2 p-8 text-muted-foreground"
      >
        <Search class="size-7" />
        <p class="m-0 text-[13px] font-semibold text-muted-foreground">Nenhum local encontrado</p>
      </div>
    </div>

    <!-- Footer action -->
    <div class="shrink-0 border-t border-border bg-card p-3">
      <Button variant="default" size="sm" class="w-full" @click="onAddLocation">
        <Plus class="size-4" />
        Adicionar Local
      </Button>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { Plus, Search } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import LocationCard from '../components/LocationCard.vue';

interface Location {
  id: string;
  title: string;
  address: string;
  status: 'open' | 'closed';
  schedule: string;
}

/**
 * @file AddressesView.vue
 * @description Demo screen listing store locations with a client-side search.
 * Swap the static `locations` data for a store action backed by your Plugin API.
 */
export default defineComponent({
  name: 'AddressesView',

  components: {
    Button,
    Plus,
    Search,
    LocationCard,
  },

  data() {
    return {
      searchQuery: '',
      locations: [
        {
          id: '1',
          title: 'Ice Cream - Centro',
          address: 'Rua Principal, 123 - Centro',
          status: 'open',
          schedule: '09:00 - 22:00',
        },
        {
          id: '2',
          title: 'Ice Cream - Praia',
          address: 'Av. Atlântica, 456 - Orla',
          status: 'closed',
          schedule: '10:00 - 20:00',
        },
        {
          id: '3',
          title: 'Ice Cream - Shopping',
          address: 'Shopping Center, Piso 2 - Loja 45',
          status: 'open',
          schedule: '10:00 - 22:00',
        },
      ] as Location[],
    };
  },

  computed: {
    filteredLocations(): Location[] {
      if (!this.searchQuery.trim()) {
        return this.locations;
      }
      const query = this.searchQuery.toLowerCase();
      return this.locations.filter(
        (loc) => loc.title.toLowerCase().includes(query) || loc.address.toLowerCase().includes(query)
      );
    },
  },

  methods: {
    onLocationClick(location: Location) {
      console.log('onLocationClick(): location', location);
    },

    onAddLocation() {
      console.log('onAddLocation()');
    },
  },
});
</script>
