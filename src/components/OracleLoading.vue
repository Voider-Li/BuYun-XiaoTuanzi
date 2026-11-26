<template>
  <div class="oracle">
    <div class="oracle__stage">
      <div class="oracle__ring">
        <div class="oracle__ring oracle__ring--2"></div>
      </div>
      <img class="oracle__mascot" :src="mascot" alt="小团子" />
    </div>
    <p class="oracle__text">{{ text }}</p>
  </div>
</template>

<script setup lang="ts">
import mascot from '../assets/xiaotuanzi.png'
withDefaults(defineProps<{ text?: string }>(), { text: '小团子正在推算…' })
</script>

<style scoped>
.oracle { display: grid; place-items: center; gap: 18px; padding: 48px 12px; }
.oracle__stage { position: relative; width: 104px; height: 104px; display: grid; place-items: center; }
.oracle__ring {
  position: absolute; inset: 0; border-radius: 50%;
  border: 2px solid var(--by-line); border-top-color: var(--by-accent); animation: spin 1.5s linear infinite;
}
.oracle__ring--2 {
  inset: 11px; border-top-color: transparent; border-bottom-color: var(--by-gold); animation: spin 2.4s linear reverse infinite;
}
.oracle__mascot { width: 62px; height: 62px; object-fit: contain; }
.oracle__text { margin: 14px 0 0; font-family: var(--font-serif); letter-spacing: 0.2em; color: var(--by-ink-2); }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
