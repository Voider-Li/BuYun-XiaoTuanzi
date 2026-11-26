<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ pillars: any[]; compact?: boolean }>()
const WX_CLASS: Record<string, string> = { 木: 'wx-mu', 火: 'wx-huo', 土: 'wx-tu', 金: 'wx-jin', 水: 'wx-shui' }
const cells = computed(() => props.pillars || [])
</script>

<template>
  <div class="pillars" :class="{ 'is-compact': compact }">
    <div v-for="p in cells" :key="p.label" class="pillars__col">
      <div class="pillars__label">{{ p.label }}</div>
      <div class="pillars__god">{{ p.shiShenGan }}</div>
      <div class="pillars__gz">
        <span :class="['pillars__char', WX_CLASS[p.ganWx]]">{{ p.gan }}</span>
        <span :class="['pillars__char', WX_CLASS[p.zhiWx]]">{{ p.zhi }}</span>
      </div>
      <div class="pillars__hide">
        <span v-for="(h, i) in p.hideGanDetail" :key="i" class="pillars__hideItem">
          <b :class="WX_CLASS[h.wx]">{{ h.gan }}</b>
          <em>{{ h.shiShen }}</em>
        </span>
      </div>
      <div v-if="!compact" class="pillars__meta">
        <span>{{ p.naYin }}</span>
        <span>{{ p.changSheng }}</span>
        <span v-if="p.xunKong">空 {{ p.xunKong }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pillars { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.pillars__col {
  background: var(--by-bg-2); border: 1px solid var(--by-line); border-radius: 12px; padding: 12px 8px; text-align: center;
}
.pillars__label { font-size: 12px; color: var(--by-ink-3); letter-spacing: 0.16em; }
.pillars__god { font-size: 12px; color: var(--by-accent); margin-top: 4px; min-height: 18px; }
.pillars__gz { display: flex; justify-content: center; gap: 6px; margin: 2px 0 8px; }
.pillars__char { font-family: var(--font-serif); font-size: calc(clamp(22px, 6vw, 32px) * var(--fs)); line-height: 1.25; }
.pillars__hide { display: flex; flex-wrap: wrap; gap: 4px 6px; justify-content: center; min-height: 20px; }
.pillars__hideItem { font-size: 11px; display: inline-flex; align-items: baseline; gap: 2px; }
.pillars__hideItem b { font-weight: 600; font-family: var(--font-serif); font-size: 13px; }
.pillars__hideItem em { font-style: normal; color: var(--by-ink-3); }
.pillars__meta { margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--by-line); display: flex; flex-wrap: wrap; gap: 2px 8px; justify-content: center; font-size: 11px; color: var(--by-ink-3); }
.pillars.is-compact .pillars__char { font-size: calc(22px * var(--fs)); }
.pillars.is-compact .pillars__col { padding: 8px 6px; }
.wx-mu { color: #4f9d69; }
.wx-huo { color: #cf4b40; }
.wx-tu { color: #b3853f; }
.wx-jin { color: #9aa3ab; }
.wx-shui { color: #3f7fb5; }

@media (max-width: 480px) {
  .pillars { gap: 6px; }
  .pillars__col { padding: 10px 4px; border-radius: 10px; }
  .pillars__gz { gap: 3px; }
  .pillars__hideItem { font-size: 10px; }
  .pillars__hideItem b { font-size: 12px; }
}
</style>
