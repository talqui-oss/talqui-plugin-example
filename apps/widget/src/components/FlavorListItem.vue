<template>
  <button
    type="button"
    class="flex w-full items-center gap-3 rounded-[10px] p-2.5 text-left transition-colors hover:bg-muted"
    @click="$emit('click')"
  >
    <!-- Icon badge (color varies by stock variant) -->
    <div class="flex size-10 shrink-0 items-center justify-center rounded-[10px]" :class="iconBoxClass">
      <component :is="icon" class="size-5" />
    </div>

    <!-- Name + stock status -->
    <div class="flex flex-1 flex-col gap-0.5">
      <p class="m-0 text-sm font-medium text-foreground">{{ name }}</p>
      <div class="flex items-center gap-1.5">
        <span class="size-2 rounded-full" :class="dotClass" />
        <span class="text-[11px] font-medium text-muted-foreground">{{ statusLabel }}</span>
      </div>
    </div>

    <ChevronRight class="size-5 shrink-0 text-muted-foreground" />
  </button>
</template>

<script lang="ts">
import { defineComponent, type PropType, type Component } from 'vue';
import { ChevronRight } from 'lucide-vue-next';

type StockStatus = 'in-stock' | 'low-stock' | 'out-of-stock';
type IconVariant = 'primary' | 'warning' | 'neutral';

export default defineComponent({
  name: 'FlavorListItem',

  components: {
    ChevronRight,
  },

  props: {
    name: {
      type: String,
      required: true,
    },
    stockStatus: {
      type: String as PropType<StockStatus>,
      default: 'in-stock',
    },
    // A Lucide (or any) icon component to render inside the badge.
    icon: {
      type: [Object, Function] as PropType<Component>,
      required: true,
    },
    iconVariant: {
      type: String as PropType<IconVariant>,
      default: 'primary',
    },
  },

  emits: ['click'],

  computed: {
    statusLabel(): string {
      const labels: Record<StockStatus, string> = {
        'in-stock': 'Em Estoque',
        'low-stock': 'Estoque Baixo',
        'out-of-stock': 'Esgotado',
      };
      return labels[this.stockStatus] ?? this.stockStatus;
    },

    iconBoxClass(): string {
      const variants: Record<IconVariant, string> = {
        primary: 'bg-blue-100 text-blue-600',
        warning: 'bg-amber-100 text-amber-600',
        neutral: 'bg-muted text-foreground',
      };
      return variants[this.iconVariant] ?? variants.primary;
    },

    dotClass(): string {
      const dots: Record<StockStatus, string> = {
        'in-stock': 'bg-green-500',
        'low-stock': 'bg-amber-500',
        'out-of-stock': 'bg-neutral-400',
      };
      return dots[this.stockStatus] ?? dots['in-stock'];
    },
  },
});
</script>
