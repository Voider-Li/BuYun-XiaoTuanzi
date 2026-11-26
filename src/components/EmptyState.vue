<script setup lang="ts">
import mascot from '../assets/xiaotuanzi.png'
withDefaults(defineProps<{ text?: string; hint?: string; action?: string }>(), {
  text: '这里还什么都没有',
  action: ''
})
const emit = defineEmits<{ (e: 'action'): void }>()
</script>

<template>
  <div class="empty">
    <div class="empty__mark"><slot name="icon"><img class="empty__mascot" :src="mascot" alt="小团子" /></slot></div>
    <p class="empty__text">{{ text }}</p>
    <p v-if="hint" class="empty__hint">{{ hint }}</p>
    <el-button v-if="action" type="primary" plain @click="emit('action')">{{ action }}</el-button>
    <slot name="extra" />
  </div>
</template>

<style scoped>
.empty { display: grid; place-items: center; gap: 8px; padding: 46px 20px; text-align: center; }
.empty__mark { display: grid; place-items: center; }
.empty__mascot { width: 72px; height: 72px; object-fit: contain; }
.empty__text { font-family: var(--font-serif); font-size: calc(16px * var(--fs)); }
.empty__hint { color: var(--by-ink-3); font-size: calc(13px * var(--fs)); line-height: 1.8; max-width: 460px; margin: 0 0 8px; }
</style>
