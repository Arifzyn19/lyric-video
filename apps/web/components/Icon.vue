<script setup lang="ts">
// Pembungkus ikon Lucide (stroke mengikuti currentColor).
import * as Icons from "lucide-vue-next";

const props = defineProps<{ name: keyof typeof Icons; size?: number | string }>();
const cmp = computed(() => (Icons as Record<string, unknown>)[props.name] as never);
</script>

<template>
  <component :is="cmp" :size="size ?? 20" :stroke-width="1.75" />
</template>