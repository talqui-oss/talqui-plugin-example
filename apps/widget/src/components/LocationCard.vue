<template>
  <button
    type="button"
    class="flex w-full flex-col gap-2 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:bg-muted"
    @click="$emit('click')"
  >
    <!-- Title + open/closed badge -->
    <div class="flex items-center justify-between gap-2">
      <h3 class="m-0 text-sm font-semibold text-foreground">{{ title }}</h3>
      <span
        class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
        :class="status === 'open' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'"
      >
        {{ status === 'open' ? 'Aberto' : 'Fechado' }}
      </span>
    </div>

    <!-- Address + schedule -->
    <div class="flex flex-col gap-1">
      <div class="flex items-center gap-1.5 text-muted-foreground">
        <MapPin class="size-4 shrink-0" />
        <p class="m-0 text-xs">{{ address }}</p>
      </div>

      <div v-if="schedule" class="flex items-center gap-1.5 text-muted-foreground">
        <Clock class="size-4 shrink-0" />
        <p class="m-0 text-xs">{{ schedule }}</p>
      </div>
    </div>
  </button>
</template>

<script lang="ts">
import { defineComponent, type PropType } from 'vue';
import { Clock, MapPin } from 'lucide-vue-next';

type LocationStatus = 'open' | 'closed';

export default defineComponent({
  name: 'LocationCard',

  components: {
    Clock,
    MapPin,
  },

  props: {
    title: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
    },
    status: {
      type: String as PropType<LocationStatus>,
      default: 'open',
    },
    schedule: {
      type: String,
      default: '',
    },
  },

  emits: ['click'],
});
</script>
