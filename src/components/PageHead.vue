<script setup lang="ts">
import IconPlus from '~icons/lucide/plus'
import IconRefreshCw from '~icons/lucide/refresh-cw'
import { useAppStore } from '../stores/app'

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  person?: boolean
  loading?: boolean
  refreshable?: boolean
  add?: boolean
}>(), {
  person: true,
  subtitle: '',
  loading: false,
  refreshable: false,
  add: true
})

const emit = defineEmits<{ (e: 'change'): void; (e: 'refresh'): void }>()
const store = useAppStore()

function pick(id: string) {
  store.setActive(id)
  emit('change')
}
</script>

<template>
  <header class="head">
    <div class="head__text">
      <h1 class="head__title">{{ title }}</h1>
      <p v-if="subtitle" class="head__sub">{{ subtitle }}</p>
    </div>
    <div class="head__tools">
      <el-select
        v-if="person && store.people.length"
        :model-value="store.activePerson?.id"
        class="head__select"
        @change="pick"
      >
        <el-option v-for="p in store.people" :key="p.id" :label="p.name" :value="p.id!" />
      </el-select>
      <el-button v-if="refreshable" :loading="loading" plain @click="emit('refresh')">
        <IconRefreshCw class="ico" />强制重算
      </el-button>
      <el-button v-if="add" plain @click="store.editing = null; store.addDialogOpen = true">
        <IconPlus class="ico" />新增人物
      </el-button>
      <slot name="extra" />
    </div>
  </header>
</template>

<style scoped>
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.head__title { margin: 0; font-family: var(--font-serif); font-size: calc(23px * var(--fs)); letter-spacing: 0.06em; }
.head__sub { margin: 4px 0 0; color: var(--by-ink-3); font-size: calc(13px * var(--fs)); }
.head__tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.head__select { width: 132px; }
.ico { margin-right: 6px; font-size: 14px; vertical-align: -2px; }
</style>
