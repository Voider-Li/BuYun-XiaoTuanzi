<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import mascot from '../assets/xiaotuanzi.png'

const route = useRoute()
// 聊天页右下角是发送按钮，且跳聊天成了自我链接，所以在该页收起
const visible = computed(() => route.name !== 'chat')
</script>

<template>
  <Transition name="dock">
    <RouterLink v-if="visible" class="dock" :to="{ name: 'chat' }" aria-label="小团子，点击跳转到聊天界面">
      <img class="dock__mascot" :src="mascot" alt="小团子" />
      <span class="dock__tip">点击跳转到聊天界面</span>
    </RouterLink>
  </Transition>
</template>

<style scoped>
.dock {
  position: fixed; right: calc(var(--by-float) + 8px); bottom: calc(var(--by-float) + 8px); z-index: 30;
  width: 64px; height: 64px; border-radius: 50%;
  display: grid; place-items: center;
  background: var(--by-glass); border: 1px solid var(--by-line); box-shadow: var(--by-shadow);
  backdrop-filter: blur(8px) saturate(1.15);
  transition: transform 0.18s ease, border-color 0.18s ease;
}
.dock__mascot { width: 48px; height: 48px; object-fit: contain; pointer-events: none; }
.dock:hover, .dock:focus-visible { transform: scale(1.14); border-color: var(--by-accent); }
.dock__tip {
  position: absolute; right: 0; bottom: calc(100% + 10px);
  padding: 6px 10px; border-radius: 9px; white-space: nowrap;
  background: var(--by-ink); color: var(--by-bg);
  font-size: 12px; letter-spacing: 0.04em;
  opacity: 0; transform: translateY(4px); pointer-events: none;
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.dock__tip::after {
  content: ''; position: absolute; top: 100%; right: 22px;
  border: 5px solid transparent; border-top-color: var(--by-ink);
}
.dock:hover .dock__tip, .dock:focus-visible .dock__tip { opacity: 1; transform: translateY(0); }
.dock-enter-active, .dock-leave-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.dock-enter-from, .dock-leave-to { opacity: 0; transform: scale(0.7); }
@media (max-width: 860px) {
  .dock { bottom: calc(var(--by-mobbar-h) + var(--by-float) + 6px + env(safe-area-inset-bottom)); width: 48px; height: 48px; }
  .dock__mascot { width: 36px; height: 36px; }
}
</style>
