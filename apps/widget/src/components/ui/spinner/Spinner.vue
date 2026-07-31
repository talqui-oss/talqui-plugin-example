<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import { LoaderCircle } from 'lucide-vue-next';

/**
 * Spinner — loading indicator built on the Lucide `LoaderCircle` icon.
 * Replaces the private `BaseSpinnerV2`. Size/color via the `class` prop.
 */
const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
  <LoaderCircle :class="cn('size-6 animate-spin text-muted-foreground', props.class)" />
</template>
