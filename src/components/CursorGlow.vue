<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * 光标光晕与拖尾：颜色跟随主题变量 --by-cursor-rgb（亮色咖、暗色浅蓝）。
 * 只响应鼠标，触屏不画；页面切到后台或动画关闭时停掉 rAF。
 */
const el = ref<HTMLCanvasElement | null>(null)
let ctx: CanvasRenderingContext2D | null = null
let raf = 0
let w = 0
let h = 0
let dpr = 1
let running = false
let lastX = 0
let lastY = 0
let lastAt = 0
let tick = 0
let rgb = '168, 200, 255'
const trail: { x: number; y: number; at: number }[] = []
const TRAIL_MAX = 18
const TRAIL_MS = 520

function readRgb() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--by-cursor-rgb').trim()
  if (v) rgb = v
}

function resize() {
  const c = el.value
  if (!c) return
  dpr = Math.min(2, window.devicePixelRatio || 1)
  w = window.innerWidth
  h = window.innerHeight
  c.width = Math.round(w * dpr)
  c.height = Math.round(h * dpr)
  c.style.width = w + 'px'
  c.style.height = h + 'px'
  ctx = c.getContext('2d')
}

function motionOff() {
  return document.documentElement.dataset.motion === 'off'
}

function draw() {
  raf = 0
  if (!ctx) return
  if (++tick % 30 === 0) readRgb()
  const now = performance.now()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const off = motionOff()
  const idle = !lastAt || now - lastAt > 1400

  while (trail.length && now - trail[0].at > TRAIL_MS) trail.shift()
  if (!off) {
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i]
      const age = (now - p.at) / TRAIL_MS
      if (age >= 1) continue
      const alpha = (1 - age) * (0.14 + (0.18 * i) / trail.length)
      ctx.beginPath()
      ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`
      ctx.arc(p.x, p.y, 2.2 + 0.09 * i, 0, Math.PI * 2)
      ctx.fill()
    }
    if (!idle) {
      const g = ctx.createRadialGradient(lastX, lastY, 0, lastX, lastY, 64)
      g.addColorStop(0, `rgba(${rgb}, 0.22)`)
      g.addColorStop(0.45, `rgba(${rgb}, 0.10)`)
      g.addColorStop(1, `rgba(${rgb}, 0)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(lastX, lastY, 64, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  if (!off && (!idle || trail.length)) {
    raf = requestAnimationFrame(draw)
  } else {
    running = false
    ctx.clearRect(0, 0, w, h)
  }
}

function kick() {
  if (running) return
  running = true
  if (!raf) raf = requestAnimationFrame(draw)
}

function onMove(e: PointerEvent) {
  if (e.pointerType === 'touch') return
  lastX = e.clientX
  lastY = e.clientY
  lastAt = performance.now()
  trail.push({ x: lastX, y: lastY, at: lastAt })
  if (trail.length > TRAIL_MAX) trail.shift()
  kick()
}

function onLeave() {
  lastAt = 0
  kick()
}

function onVisibility() {
  if (document.hidden) {
    trail.length = 0
    lastAt = 0
    if (ctx) ctx.clearRect(0, 0, w, h)
    running = false
    if (raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}

onMounted(() => {
  readRgb()
  resize()
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  document.addEventListener('visibilitychange', onVisibility)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  window.removeEventListener('pointermove', onMove)
  document.documentElement.removeEventListener('pointerleave', onLeave)
  document.removeEventListener('visibilitychange', onVisibility)
  if (raf) cancelAnimationFrame(raf)
})
</script>

<template>
  <canvas ref="el" class="by-cursor" aria-hidden="true"></canvas>
</template>

<style scoped>
.by-cursor {
  position: fixed;
  inset: 0;
  z-index: 3;
  pointer-events: none;
}
</style>