<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { http } from '../api/client'
import { useAppStore } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import OracleLoading from '../components/OracleLoading.vue'
import StarRating from '../components/StarRating.vue'
import EmptyState from '../components/EmptyState.vue'
import IconChevronLeft from '~icons/lucide/chevron-left'
import IconChevronRight from '~icons/lucide/chevron-right'

const store = useAppStore()
const now = new Date()
const year = ref(now.getFullYear())
const month = ref(now.getMonth() + 1)
const data = ref<any>(null)
const loading = ref(false)
const selected = ref<string>('')

const BANDS = [
  { min: 85, name: '旺盛', cls: 'b1' },
  { min: 72, name: '平顺', cls: 'b2' },
  { min: 55, name: '平稳', cls: 'b3' },
  { min: 42, name: '低迷前夜', cls: 'b4' },
  { min: 0, name: '低迷', cls: 'b5' }
]
const bandOf = (s: number) => BANDS.find((b) => s >= b.min)!
const DIM_LABEL: Record<string, string> = { romance: '桃花', career: '事业', wealth: '财运', health: '健康' }
const dimLabel = (k: string) => DIM_LABEL[k] || k

async function load(refresh = false) {
  const p = store.activePerson
  if (!p?.id) { data.value = null; return }
  loading.value = true
  try {
    data.value = await http.get(`/fortune/monthly?personId=${p.id}&year=${year.value}&month=${month.value}${refresh ? '&refresh=1' : ''}`)
    const todayStr = store.today || ''
    selected.value = data.value.days?.some((d: any) => d.date === todayStr) ? todayStr : data.value.days?.[0]?.date || ''
  } catch (e: any) {
    ElMessage.error(e.message || '本月运势生成失败')
    data.value = null
  } finally {
    loading.value = false
  }
}

async function regenerate() {
  if (store.aiReady) {
    try {
      await ElMessageBox.confirm('重新生成整月走势会消耗一次 AI 调用，确定继续？', '重新生成', { type: 'warning' })
    } catch { return }
  }
  await load(true)
  ElMessage.success('已重新生成')
}

function shift(delta: number) {
  let y = year.value
  let m = month.value + delta
  if (m < 1) { m = 12; y-- }
  if (m > 12) { m = 1; y++ }
  year.value = y
  month.value = m
}

function backToThisMonth() {
  const d = new Date()
  year.value = d.getFullYear()
  month.value = d.getMonth() + 1
}

const isThisMonth = computed(() => year.value === now.getFullYear() && month.value === now.getMonth() + 1)

const cells = computed(() => {
  if (!data.value?.days?.length) return []
  const first = new Date(`${data.value.days[0].date}T12:00:00`)
  const lead = (first.getDay() + 6) % 7
  const list: any[] = Array.from({ length: lead }, () => null)
  const keyDates = new Set((data.value.keyDays || []).map((k: any) => k.date))
  data.value.days.forEach((d: any) => list.push({ ...d, key: keyDates.has(d.date) }))
  while (list.length % 7) list.push(null)
  return list
})

const currentDay = computed(() => (data.value?.days || []).find((d: any) => d.date === selected.value) || null)

watch(() => store.activePersonId, () => load())
onMounted(load)
</script>

<template>
  <div class="by-page">
    <PageHead title="本月运势" :subtitle="`${year} 年 ${month} 月 · ${data?.source === 'ai' ? 'AI 解读' : '本地规则推导'} · 生成于 ${(data?.generatedAt || '').replace('T', ' ').slice(0, 16)}`" @change="load" @refresh="regenerate" refreshable :loading="loading" />

    <EmptyState
      v-if="!store.activePerson"
      text="还没有人物档案"
      hint="月运需要一个人的八字与流月干支相互作用才能推算。"
      action="添加人物"
      @action="store.editing = null; store.addDialogOpen = true"
    />

    <OracleLoading v-else-if="loading && !data" text="小团子正在铺开整月走势…" />

    <template v-else-if="data">
      <section class="by-card overview">
        <div class="overview__head">
          <div>
            <div class="by-card-title">月度概览</div>
            <p class="overview__text">{{ data.overview.text }}</p>
          </div>
          <div class="overview__score">
            <strong>{{ Math.round(data.overview.score) }}</strong>
            <StarRating :stars="Math.max(1, Math.min(5, Math.round(data.overview.score / 20)))" :level="data.overview.level" :size="14" />
          </div>
        </div>
        <div class="months">
          <el-button plain :icon="IconChevronLeft" @click="shift(-1)">上月</el-button>
          <el-button plain :icon="IconChevronRight" @click="shift(1)">下月</el-button>
          <el-button v-if="!isThisMonth" text @click="backToThisMonth">回到本月</el-button>
          <el-button text @click="regenerate">重新生成</el-button>
        </div>
      </section>

      <section class="by-card">
        <div class="by-card-title">周度节奏</div>
        <div class="weeks">
          <button v-for="w in data.weeks" :key="w.index" class="week" @click="selected = w.best">
            <span class="week__no">第 {{ w.index }} 周</span>
            <span class="week__range">{{ w.range }}</span>
            <span class="week__score" :class="bandOf(w.score).cls">{{ Math.round(w.score) }}</span>
            <span class="week__summary">{{ w.summary }}</span>
          </button>
        </div>
      </section>

      <div class="cal-wrap">
        <section class="by-card cal">
          <div class="by-card-title">整月走势<i class="legend"><em v-for="b in BANDS" :key="b.cls" :class="b.cls">{{ b.name }}</em></i></div>
          <div class="cal__week">
            <span v-for="w in ['一', '二', '三', '四', '五', '六', '日']" :key="w">{{ w }}</span>
          </div>
          <div class="cal__grid">
            <button
              v-for="(c, i) in cells"
              :key="i"
              class="cal__cell"
              :class="[c ? bandOf(c.score).cls : 'empty', { on: c && c.date === selected, today: c && c.date === store.today }]"
              :disabled="!c"
              @click="c && (selected = c.date)"
            >
              <template v-if="c">
                <span class="cal__day">{{ Number(c.date.slice(8)) }}<i v-if="c.key" class="cal__star">★</i></span>
                <span class="cal__gz">{{ c.ganzhi }}</span>
                <span class="cal__num">{{ Math.round(c.score) }}</span>
              </template>
            </button>
          </div>
        </section>

        <section class="by-card daypanel">
          <template v-if="currentDay">
            <div class="daypanel__head">
              <h3>{{ currentDay.date.replace(/-/g, ' / ') }}</h3>
              <span class="daypanel__band" :class="bandOf(currentDay.score).cls">{{ currentDay.band }}</span>
            </div>
            <p class="daypanel__gz">{{ currentDay.ganzhi }}日 · {{ currentDay.lunar }} · {{ currentDay.shiShen }}（{{ currentDay.role }}）</p>
            <div class="daypanel__score"><strong>{{ Math.round(currentDay.score) }}</strong><em>综合</em></div>
            <div class="daypanel__dims">
              <span v-for="(v, k) in currentDay.dims" :key="k"><b>{{ dimLabel(String(k)) }}</b>{{ Math.round(v) }}</span>
            </div>
            <p class="daypanel__note">{{ currentDay.note }}</p>
          </template>
          <p v-else class="daypanel__empty">点左侧任意一天看当日点评。</p>
        </section>
      </div>

      <section v-if="data.advice?.length" class="by-card">
        <div class="by-card-title">本月建议</div>
        <ul class="adv"><li v-for="(a, i) in data.advice" :key="i">{{ a }}</li></ul>
      </section>

      <p class="disc">{{ store.disclaimer }}</p>
    </template>
  </div>
</template>

<style scoped>
.overview__head { display: flex; gap: 20px; justify-content: space-between; align-items: flex-start; }
.overview__text { margin: 0; line-height: 1.9; max-width: 70ch; }
.overview__score { text-align: center; flex: none; }
.overview__score strong { display: block; font-family: var(--font-serif); font-size: 30px; color: var(--by-accent); }
.months { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
.weeks { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.week { text-align: left; background: var(--by-bg-2); border: 1px solid var(--by-line); border-radius: 12px; padding: 12px; cursor: pointer; display: flex; flex-direction: column; gap: 4px; font-family: inherit; color: inherit; transition: 0.16s; }
.week:hover { border-color: var(--by-accent); }
.week__no { font-size: 12px; color: var(--by-ink-3); letter-spacing: 0.1em; }
.week__range { font-family: var(--font-serif); font-size: 15px; }
.week__score { font-family: var(--font-serif); font-size: 22px; border-radius: 6px; padding: 0 8px; display: inline-block; }
.week__summary { font-size: 12px; color: var(--by-ink-2); line-height: 1.7; }
.cal-wrap { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: var(--by-gap); align-items: start; }
@media (max-width: 1080px) { .cal-wrap { grid-template-columns: 1fr; } }
.legend { font-style: normal; margin-left: auto; display: inline-flex; gap: 6px; align-items: center; font-size: 11px; font-weight: 400; }
.legend em { font-style: normal; padding: 1px 6px; border-radius: 4px; }
.cal__week { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin-bottom: 6px; }
.cal__week span { text-align: center; font-size: 11px; color: var(--by-ink-3); }
.cal__grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
.cal__cell { border: 1px solid transparent; border-radius: 10px; padding: 8px 4px; display: flex; flex-direction: column; align-items: center; gap: 2px; cursor: pointer; font-family: inherit; transition: 0.14s; min-height: 66px; }
.cal__cell.empty { background: transparent; cursor: default; }
.cal__cell:not(.empty) { background: var(--by-bg-2); }
.cal__cell:not(.empty):hover { transform: translateY(-1px); }
.cal__cell.on { border-color: var(--by-accent); box-shadow: 0 0 0 1px var(--by-accent) inset; }
.cal__cell.today { outline: 1px dashed var(--by-gold); }
.cal__day { font-family: var(--font-serif); font-size: 15px; position: relative; }
.cal__star { position: absolute; top: -6px; right: -10px; font-style: normal; font-size: 9px; color: var(--by-gold); }
.cal__gz { font-size: 10px; color: var(--by-ink-3); letter-spacing: 0.04em; }
.cal__num { font-size: 12px; font-family: var(--font-serif); }
.b1 { background: rgba(207, 75, 64, 0.16); color: #cf4b40; }
.b2 { background: rgba(212, 168, 90, 0.16); color: #b8863b; }
.b3 { background: rgba(93, 156, 124, 0.14); color: #4f9d69; }
.b4 { background: rgba(90, 130, 180, 0.14); color: #3f7fb5; }
.b5 { background: rgba(120, 120, 130, 0.14); color: var(--by-ink-3); }
.cal__cell.b1, .cal__cell.b2, .cal__cell.b3, .cal__cell.b4, .cal__cell.b5 { border: 1px solid var(--by-line); }
.daypanel__head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.daypanel__head h3 { margin: 0; font-family: var(--font-serif); font-size: calc(18px * var(--fs)); }
.daypanel__band { font-size: 12px; padding: 2px 8px; border-radius: 999px; }
.daypanel__gz { margin: 8px 0 0; font-size: 13px; color: var(--by-ink-2); }
.daypanel__score { margin: 10px 0 6px; display: flex; align-items: baseline; gap: 8px; }
.daypanel__score strong { font-family: var(--font-serif); font-size: 30px; color: var(--by-accent); }
.daypanel__score em { font-style: normal; font-size: 12px; color: var(--by-ink-3); }
.daypanel__dims { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; font-size: 12px; }
.daypanel__dims span { background: var(--by-bg-2); border-radius: 8px; padding: 5px 8px; display: flex; justify-content: space-between; }
.daypanel__dims b { font-weight: 500; color: var(--by-ink-3); }
.daypanel__note { margin: 12px 0 0; line-height: 1.9; font-size: calc(13px * var(--fs)); }
.daypanel__empty { color: var(--by-ink-3); text-align: center; margin: 30px 0; }
.adv { margin: 0; padding-left: 20px; line-height: 1.9; }
.disc { margin: 0 2px; font-size: 12px; color: var(--by-ink-3); line-height: 1.8; }
</style>
