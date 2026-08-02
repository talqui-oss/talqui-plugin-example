<template>
  <div class="flex items-center gap-3 rounded-[10px] p-2.5 transition-colors hover:bg-muted">
    <!-- Icon badge -->
    <div
      class="flex size-10 shrink-0 items-center justify-center rounded-[10px]"
      :class="flavor.isAvailable ? 'bg-blue-100 text-blue-600' : 'bg-muted text-muted-foreground'"
    >
      <IceCream class="size-5" />
    </div>

    <!-- Name + meta -->
    <div class="flex flex-1 flex-col gap-0.5">
      <p class="m-0 text-sm font-medium text-foreground">{{ flavor.name }}</p>
      <div class="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>{{ price }}</span>
        <span aria-hidden="true">·</span>
        <span :class="quantity > 0 ? '' : 'text-red-600'">
          {{ quantity > 0 ? `${quantity} em estoque` : 'Sem estoque' }}
        </span>
      </div>
    </div>

    <!-- Order action -->
    <Button variant="default" size="sm" :disabled="!canOrder" @click="$emit('order', flavor)"> Pedir </Button>
  </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from 'vue';
import { IceCream } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import type { IFlavor } from '@/types/iceCream';

export default defineComponent({
  name: 'FlavorListItem',

  components: {
    IceCream,
    Button,
  },

  props: {
    flavor: {
      type: Object as PropType<IFlavor>,
      required: true,
    },
    quantity: {
      type: Number,
      default: 0,
    },
  },

  emits: ['order'],

  computed: {
    price(): string {
      return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(this.flavor.pricePerScoop);
    },

    canOrder(): boolean {
      return this.flavor.isAvailable && this.quantity > 0;
    },
  },
});
</script>
