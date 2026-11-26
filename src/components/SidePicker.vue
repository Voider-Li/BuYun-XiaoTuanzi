<script setup lang="ts">
import DraftForm from './DraftForm.vue'
import type { Person } from '../stores/app'

defineProps<{
  title: string
  mode: 'saved' | 'draft'
  personId: string
  draft: Person
  people: Person[]
  chart?: { name: string; pillars: string; dayMaster: string; shengXiao: string } | null
}>()

const emit = defineEmits<{
  (e: 'update:mode', v: 'saved' | 'draft'): void
  (e: 'update:personId', v: string): void
  (e: 'update:draft', v: Person): void
}>()
</script>

<template>
  <section class="by-card side">
    <div class="by-card-title">{{ title }}</div>

    <el-radio-group :model-value="mode" size="small" class="side__mode" @update:model-value="(v: any) => emit('update:mode', v)">
      <el-radio-button value="saved">已有人物</el-radio-button>
      <el-radio-button value="draft">临时填写</el-radio-button>
    </el-radio-group>

    <el-select
      v-if="mode === 'saved'"
      :model-value="personId"
      placeholder="选择人物"
      class="side__select"
      @update:model-value="(v: any) => emit('update:personId', String(v))"
    >
      <el-option v-for="p in people" :key="p.id" :label="p.name + (p.relation ? ' · ' + p.relation : '')" :value="p.id || ''" />
    </el-select>
    <DraftForm v-else :model-value="draft" @update:model-value="(v: Person) => emit('update:draft', v)" />

    <div v-if="chart" class="side__chart">
      <b>{{ chart.name }}</b>
      <span>{{ chart.pillars }}</span>
      <em>{{ chart.dayMaster }} · {{ chart.shengXiao }}</em>
    </div>
  </section>
</template>

<style scoped>
.side { display: flex; flex-direction: column; gap: 10px; }
.side__mode { align-self: flex-start; }
.side__select { width: 100%; }
.side__chart { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; padding: 10px 12px; background: var(--by-bg-2); border-radius: 10px; font-size: 13px; }
.side__chart b { font-family: var(--font-serif); font-size: 15px; }
.side__chart span { letter-spacing: 0.1em; color: var(--by-ink); }
.side__chart em { font-style: normal; color: var(--by-ink-3); }
</style>
