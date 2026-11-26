<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useAppStore } from './stores/app'
import AppNav from './components/AppNav.vue'
import PersonFormDialog from './components/PersonFormDialog.vue'
import MascotDock from './components/MascotDock.vue'
import StarSky from './components/StarSky.vue'
import CursorGlow from './components/CursorGlow.vue'

const store = useAppStore()
const err = ref('')
const retrying = ref(false)

async function boot() {
  retrying.value = true
  err.value = ''
  try {
    await store.bootstrap()
    if (!store.hasPeople) store.addDialogOpen = true
  } catch (e: any) {
    err.value = e.message || String(e)
  } finally {
    retrying.value = false
  }
}

onMounted(boot)
</script>

<template>
  <div v-if="err" class="boot-fail">
    <div class="boot-fail__box">
      <h2>本地服务未响应</h2>
      <p>{{ err }}</p>
      <p class="boot-fail__hint">请先在项目目录执行 <code>npm run dev</code>（或 <code>npm run dev:server</code>），再重试。</p>
      <el-button type="primary" :loading="retrying" @click="boot">重新连接</el-button>
    </div>
  </div>

  <template v-else-if="store.loaded">
    <StarSky />
    <CursorGlow />
    <AppNav />
    <main class="by-main">
      <router-view v-slot="{ Component }">
        <transition name="by-fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
    <PersonFormDialog />
    <MascotDock />
  </template>

  <div v-else class="boot-wait">小团子正在起盘…</div>
</template>

<style scoped>
.boot-wait {
  width: 100%;
  height: 100vh;
  display: grid;
  place-items: center;
  color: var(--by-ink-3);
  font-family: var(--font-serif);
  letter-spacing: 0.2em;
}
.boot-fail {
  width: 100%;
  height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
}
.boot-fail__box {
  max-width: 460px;
  text-align: center;
  background: var(--by-card);
  border: 1px solid var(--by-line);
  border-radius: 14px;
  padding: 28px;
}
.boot-fail__box h2 { margin: 0 0 10px; font-family: var(--font-serif); }
.boot-fail__box p { color: var(--by-ink-2); line-height: 1.7; margin: 6px 0; }
.boot-fail__hint { font-size: 12px; color: var(--by-ink-3); }
.boot-fail__hint code { background: var(--by-bg-2); padding: 2px 6px; border-radius: 4px; }
</style>
