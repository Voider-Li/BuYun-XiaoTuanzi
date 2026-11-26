<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

/** 滚动时只挪星野层：远景 1 倍、近景 2 倍。近景乘 2，所以位移上限要留在 inset 的 40px 以内 */
const MAX = 16
let raf = 0

function shift() {
  raf = 0
  const y = window.scrollY || document.documentElement.scrollTop || 0
  document.documentElement.style.setProperty('--by-star-shift', `${Math.min(MAX, y * 0.03).toFixed(2)}px`)
}

function onScroll() {
  if (!raf) raf = requestAnimationFrame(shift)
}

onMounted(() => {
  shift()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  if (raf) cancelAnimationFrame(raf)
})
</script>

<template>
  <div class="by-stars" aria-hidden="true">
    <div class="by-stars__sky"></div>
    <div class="by-stars__milky"></div>
    <div class="by-stars__far"></div>
    <div class="by-stars__near"></div>
  </div>
</template>
