<template>
  <div class="flex flex-col gap-4 p-4">
    <!-- Loading the flavor -->
    <div v-if="loading" class="flex items-center justify-center py-10">
      <Spinner class="size-7" />
    </div>

    <!-- Could not load the flavor -->
    <div v-else-if="loadError" class="flex flex-col items-center gap-3 py-8 text-center">
      <p class="m-0 text-[13px] font-semibold text-red-600">{{ loadError }}</p>
      <Button variant="outline" size="sm" @click="close">Fechar</Button>
    </div>

    <!-- Success -->
    <div v-else-if="order" class="flex flex-col items-center gap-3 py-6 text-center">
      <CheckCircle2 class="size-10 text-green-600" />
      <div>
        <p class="m-0 text-sm font-semibold text-foreground">Pedido confirmado!</p>
        <p class="m-0 text-xs text-muted-foreground">
          {{ order.items[0].scoops }} bola(s) de {{ order.items[0].flavorName }} ·
          {{ formatCurrency(order.totalPrice) }}
        </p>
      </div>
      <Button variant="default" size="sm" class="w-full" @click="close">Fechar</Button>
    </div>

    <!-- Order form -->
    <template v-else-if="flavor">
      <div class="flex items-center gap-3">
        <div class="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-blue-100 text-blue-600">
          <IceCream class="size-6" />
        </div>
        <div>
          <h2 class="m-0 text-sm font-bold text-foreground">{{ flavor.name }}</h2>
          <p class="m-0 text-xs text-muted-foreground">{{ formatCurrency(flavor.pricePerScoop) }} / bola</p>
        </div>
      </div>

      <!-- Customer name -->
      <label class="flex flex-col gap-1">
        <span class="text-xs font-medium text-foreground">Nome do cliente</span>
        <input
          v-model="customerName"
          type="text"
          placeholder="Ex.: Maria Silva"
          class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </label>

      <!-- Scoops stepper -->
      <div class="flex flex-col gap-1">
        <span class="text-xs font-medium text-foreground">Bolas</span>
        <div class="flex items-center gap-3">
          <Button variant="outline" size="icon" :disabled="scoops <= 1" @click="scoops--">
            <Minus class="size-4" />
          </Button>
          <span class="min-w-6 text-center text-sm font-semibold text-foreground">{{ scoops }}</span>
          <Button variant="outline" size="icon" :disabled="scoops >= 10" @click="scoops++">
            <Plus class="size-4" />
          </Button>
          <span class="ml-auto text-sm font-semibold text-foreground">{{ formatCurrency(total) }}</span>
        </div>
      </div>

      <p v-if="submitError" class="m-0 text-xs font-semibold text-red-600">{{ submitError }}</p>

      <div class="flex gap-2">
        <Button variant="outline" size="sm" class="flex-1" :disabled="submitting" @click="close">Cancelar</Button>
        <Button variant="default" size="sm" class="flex-1" :disabled="!canSubmit" @click="submit">
          <Spinner v-if="submitting" class="size-4" />
          <span v-else>Confirmar pedido</span>
        </Button>
      </div>
    </template>
  </div>
</template>

<script lang="ts">
import axios from 'axios';
import { defineComponent } from 'vue';
import { CheckCircle2, IceCream, Minus, Plus } from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { readPopupContext, setPopupHeight, closePopup, type PopupContext } from '@/utils/popupBridge';
import type { IFlavor, IOrder } from '@/types/iceCream';

const API_ADDRESS = import.meta.env.VITE_PLUGIN_API_ADDRESS;

/**
 * @file PopupOrderView.vue
 * @description The order form shown as a POPUP over the conversation (route
 * `/popup/order/:flavorID`, opened from the flavors list via `modal:show`).
 *
 * A popup is an isolated iframe: it does not share the sidebar's Pinia state or its
 * `widget:session` dialogue. It gets its context (auth token, widgetID) from URL query
 * params (see src/utils/popupBridge.ts) and calls the API directly:
 *   • `POST /flavors/read`  — load the chosen flavor;
 *   • `POST /orders/create` — place the order, then close the popup.
 */
export default defineComponent({
  name: 'PopupOrderView',

  components: {
    CheckCircle2,
    IceCream,
    Minus,
    Plus,
    Button,
    Spinner,
  },

  data() {
    return {
      context: readPopupContext() as PopupContext,
      loading: true,
      loadError: '',
      flavor: null as IFlavor | null,
      customerName: '',
      scoops: 1,
      submitting: false,
      submitError: '',
      order: null as IOrder | null,
    };
  },

  computed: {
    total(): number {
      return this.flavor ? this.flavor.pricePerScoop * this.scoops : 0;
    },

    canSubmit(): boolean {
      return !this.submitting && this.customerName.trim().length > 0;
    },
  },

  mounted() {
    this.loadFlavor();
  },

  methods: {
    formatCurrency(value: number): string {
      return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    },

    // Report the popup's real content height so the host can size the modal iframe.
    reportHeight() {
      this.$nextTick(() => setPopupHeight(this.context.widgetID, document.documentElement.scrollHeight));
    },

    async loadFlavor() {
      const flavorID = this.$route.params.flavorID as string;
      this.loading = true;
      this.loadError = '';
      try {
        const { data } = await axios.post<{ flavor: IFlavor }>(
          `${API_ADDRESS}/flavors/read`,
          { flavorID },
          { headers: { Authorization: `Bearer ${this.context.token}` } }
        );
        this.flavor = data.flavor;
      } catch (err) {
        this.loadError = 'Não foi possível carregar o sabor.';
        console.error('loadFlavor()', err);
      } finally {
        this.loading = false;
        this.reportHeight();
      }
    },

    async submit() {
      if (!this.flavor || !this.canSubmit) return;
      this.submitting = true;
      this.submitError = '';
      try {
        const { data } = await axios.post<{ order: IOrder }>(
          `${API_ADDRESS}/orders/create`,
          {
            customerName: this.customerName.trim(),
            items: [{ flavorID: this.flavor.flavorID, scoops: this.scoops }],
          },
          { headers: { Authorization: `Bearer ${this.context.token}` } }
        );
        this.order = data.order;
      } catch (err) {
        this.submitError = 'Não foi possível criar o pedido.';
        console.error('submit()', err);
      } finally {
        this.submitting = false;
        this.reportHeight();
      }
    },

    close() {
      closePopup(this.context.widgetID);
    },
  },
});
</script>
