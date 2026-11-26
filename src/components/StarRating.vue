<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ stars: number; size?: number; level?: string }>()
const arr = computed(() => Array.from({ length: 5 }, (_, i) => (i < props.stars ? 1 : 0)))
</script>

<template>
  <span class="stars" :style="{ fontSize: (size || 15) + 'px' }">
    <span v-for="(v, i) in arr" :key="i" :class="{ off: !v }">★</span>
    <em v-if="level">{{ level }}</em>
  </span>
</template>

<style scoped>
.stars { display: inline-flex; align-items: center; gap: 1px; color: var(--by-gold); letter-spacing: 1px; }
.stars .off { opacity: 0.25; }
.stars em { font-style: normal; margin-left: 8px; color: var(--by-ink-2); font-size: 12px; letter-spacing: 0; }
</style>
