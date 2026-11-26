<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ score: number; label?: string; size?: number }>()
const R = 52
const C = 2 * Math.PI * R
const offset = computed(() => C * (1 - Math.max(0, Math.min(100, props.score)) / 100))
const color = computed(() => {
  const s = props.score
  if (s >= 80) return 'var(--by-accent)'
  if (s >= 65) return 'var(--by-gold)'
  if (s >= 50) return 'var(--by-jade)'
  if (s >= 38) return '#c08a3e'
  return 'var(--by-ink-3)'
})
</script>

<template>
  <div class="donut" :style="{ width: (size || 150) + 'px', height: (size || 150) + 'px' }">
    <svg viewBox="0 0 120 120">
      <circle cx="60" cy="60" :r="R" fill="none" stroke="var(--by-line)" stroke-width="9" />
      <circle
        cx="60" cy="60" :r="R" fill="none" :stroke="color" stroke-width="9" stroke-linecap="round"
        :stroke-dasharray="C" :stroke-dashoffset="offset" transform="rotate(-90 60 60)"
      />
    </svg>
    <div class="donut__mid">
      <strong :style="{ color }">{{ Math.round(score) }}</strong>
      <span>{{ label }}</span>
    </div>
  </div>
</template>

<style scoped>
.donut { position: relative; display: grid; place-items: center; }
.donut svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.donut svg circle:last-of-type { transition: stroke-dashoffset 0.9s ease, stroke 0.4s; }
.donut__mid { text-align: center; }
.donut__mid strong { display: block; font-size: 28px; font-family: var(--font-serif); line-height: 1.2; }
.donut__mid span { font-size: 12px; color: var(--by-ink-2); letter-spacing: 0.1em; }
</style>
