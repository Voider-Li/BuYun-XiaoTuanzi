<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { http } from '../api/client'
import { useAppStore } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import PillarBoard from '../components/PillarBoard.vue'
import StarRating from '../components/StarRating.vue'
import OracleLoading from '../components/OracleLoading.vue'
import EmptyState from '../components/EmptyState.vue'
import IconChevronRight from '~icons/lucide/chevron-right'
import IconSparkles from '~icons/lucide/sparkles'
import IconArrowLeft from '~icons/lucide/arrow-left'
import mascot from '../assets/xiaotuanzi.png'

const props = defineProps<{ personId?: string }>()
const embedded = computed(() => !!props.personId)
const store = useAppStore()
const data = ref<any>(null)
const chart = ref<any>(null)
const loading = ref(false)
const switching = ref(false)
const today = ref(store.today || new Date().toISOString().slice(0, 10))

const person = computed(() => (props.personId ? store.personById(props.personId) : store.activePerson))

const greeting = computed(() => {
  const h = new Date().getHours()
  const word = h < 6 ? '夜已深' : h < 11 ? '早安' : h < 14 ? '午安' : h < 18 ? '下午好' : h < 23 ? '晚上好' : '夜已深'
  const name = person.value?.name
  return name ? `${word}，${name}` : word
})

const dateLine = computed(() => {
  const d = new Date(today.value + 'T12:00:00')
  const wk = '日一二三四五六'[d.getDay()]
  const a = data.value?.almanac
  return `${today.value.replace(/-/g, ' 年 ').replace(/(\d{4} 年 \d{2}) 年 /, '$1 月 ')} · 星期${wk}${a ? ' · ' + a.lunarText : ''}`
})

async function loadChart() {
  const p = person.value
  if (!p?.id) return
  chart.value = await http.get(`/chart?personId=${p.id}`)
}

async function load(refresh = false) {
  const p = person.value
  if (!p?.id) {
    data.value = null
    return
  }
  loading.value = true
  try {
    const [rec] = await Promise.all([
      http.get(`/fortune/daily?personId=${p.id}&date=${today.value}${refresh ? '&refresh=1' : ''}`),
      loadChart()
    ])
    data.value = rec
  } catch (e: any) {
    ElMessage.error(e.message || '今日运势生成失败')
    data.value = null
  } finally {
    loading.value = false
  }
}

async function switchPerson() {
  switching.value = true
  data.value = null
  chart.value = null
  await new Promise((r) => setTimeout(r, 420))
  await load()
  switching.value = false
}

async function refresh() {
  if (store.aiReady) {
    try {
      await ElMessageBox.confirm('重新推算会覆盖今天的本地结果，并消耗一次 AI 调用。确定继续？', '强制重算', { type: 'warning', confirmButtonText: '继续重算', cancelButtonText: '取消' })
    } catch {
      return
    }
  }
  await load(true)
  ElMessage.success('已重新推算')
}

watch(() => [props.personId, store.activePersonId], () => { if (!embedded.value) switchPerson() })
onMounted(load)

const dims = computed(() => {
  const d = data.value?.dims || {}
  return ['romance', 'career', 'wealth', 'health'].map((k) => d[k]).filter(Boolean)
})
const almanac = computed(() => data.value?.almanac || {})
const lucky = computed(() => data.value?.lucky || {})
const overall = computed(() => data.value?.overall || {})
const isLocal = computed(() => data.value?.source === 'local')
</script>

<template>
  <div class="by-page">
    <PageHead v-if="!embedded" title="今日" :subtitle="dateLine" @change="switchPerson" @refresh="refresh" refreshable :loading="loading" />
    <PageHead v-else :title="(person?.name || '') + ' 的今日'" :subtitle="dateLine" :person="false" :refreshable="false" @change="load">
      <template #extra>
        <el-button plain @click="refresh">强制重算</el-button>
        <RouterLink class="back" :to="{ name: 'people' }"><IconArrowLeft class="ico" />返回人物管理</RouterLink>
      </template>
    </PageHead>

    <EmptyState
      v-if="!person"
      text="还没有人物档案"
      hint="先添加一个人的姓名、性别与出生日期，排盘在本地完成，之后每天打开都能直接看。"
      action="添加人物"
      @action="store.editing = null; store.addDialogOpen = true"
    />

    <OracleLoading v-else-if="switching || (loading && !data)" text="小团子正在掐指观星" />

    <template v-else-if="data">
      <section class="by-card hero">
        <div class="hero__left">
          <h2 class="hero__greet">{{ greeting }}</h2>
          <p class="hero__sub">
            {{ data.pillars }} · {{ data.dayMaster }}
            <span class="hero__tag">{{ data.role }}</span>
          </p>
          <div class="hero__score">
            <StarRating :stars="overall.stars" :level="overall.level" :size="20" />
            <span class="hero__num">{{ Math.round(overall.score) }}</span>
          </div>
          <p class="hero__summary">{{ overall.summary }}</p>
          <p v-if="isLocal" class="hero__note">
            本页由本地命理规则引擎推导{{ data.aiSkipped ? '，未调用 AI' : data.fallbackReason ? `（AI 未完成本次文案，已回落本地结果：${data.fallbackReason}）` : '' }}。
            <RouterLink class="hero__link" :to="{ name: 'settings' }">去设置接口</RouterLink>
          </p>
        </div>
        <div class="hero__right">
          <img class="hero__mascot" :src="mascot" alt="小团子" />
        </div>
      </section>

      <section class="by-card">
        <div class="by-card-title">四柱八字<em>{{ chart?.xingZuo }} · {{ chart?.shengXiao }}</em></div>
        <PillarBoard v-if="chart" :pillars="chart.pillars" />
        <div v-if="chart" class="hero__chartmeta">
          <span>日主 {{ chart.dayMaster.name }}（{{ chart.dayMaster.yinYang }}{{ chart.dayMaster.wx }}）</span>
          <span>旺衰 {{ chart.strength.level }} {{ chart.strength.score }}</span>
          <span>格局 {{ chart.geJu.name }}</span>
          <span>喜用 {{ chart.yongShen.xi.join('、') }}</span>
          <span>忌 {{ chart.yongShen.ji.join('、') }}</span>
        </div>
      </section>

      <div class="by-grid-2">
        <section class="by-card">
          <div class="by-card-title">当日黄历</div>
          <div class="alm">
            <div class="alm__row"><b>农历</b><span>{{ almanac.lunarText }}</span></div>
            <div class="alm__row"><b>干支</b><span>{{ almanac.ganzhi?.year }}年 {{ almanac.ganzhi?.month }}月 {{ almanac.ganzhi?.day }}日</span></div>
            <div class="alm__row"><b>宜</b><span class="alm__yi">{{ (almanac.yi || []).join(' · ') }}</span></div>
            <div class="alm__row"><b>忌</b><span class="alm__ji">{{ (almanac.ji || []).join(' · ') }}</span></div>
            <div class="alm__row"><b>冲煞</b><span>{{ almanac.chong }} · {{ almanac.sha }}</span></div>
            <div class="alm__row"><b>其他</b><span>{{ almanac.naYin }}｜{{ almanac.xiu }}｜{{ almanac.tianShen }}</span></div>
          </div>
        </section>

        <div class="pair">
          <section class="by-card rel">
            <div class="by-card-title">今日与命盘的互动</div>
            <ul class="rel__list">
              <li v-for="(r, i) in data.relations" :key="i">{{ r.text }}</li>
              <li v-if="!data.relations?.length">流日干支与本命无明显刑冲合害，宜按原计划推进。</li>
            </ul>
          </section>

          <section class="by-card lucky">
            <div class="by-card-title">今日助力</div>
            <div class="lucky__grid">
              <div class="lucky__item">
                <span class="lucky__k">幸运色</span>
                <span class="lucky__v">
                  <i class="lucky__swatch" :style="{ background: lucky.colorHex }"></i>
                  {{ lucky.colorName }}
                  <template v-if="lucky.altColorName">
                    <i class="lucky__swatch" :style="{ background: lucky.altColorHex }"></i>{{ lucky.altColorName }}
                  </template>
                </span>
              </div>
              <div class="lucky__item"><span class="lucky__k">幸运数字</span><span class="lucky__v num">{{ (lucky.numbers || []).join(' / ') }}</span></div>
              <div class="lucky__item"><span class="lucky__k">幸运方位</span><span class="lucky__v">{{ lucky.direction }}<em class="lucky__alt">财位 {{ lucky.altDirection }}</em></span></div>
            </div>
            <p class="lucky__reason">{{ lucky.reason }}</p>
          </section>
        </div>
      </div>

      <section class="by-card dimbox">
        <div class="by-card-title">分项运势</div>
        <div class="dimbox__grid">
          <div v-for="d in dims" :key="d.key" class="dim">
            <div class="dim__head"><span>{{ d.label }}</span><StarRating :stars="d.stars" :size="13" /></div>
            <div class="dim__score">{{ Math.round(d.score) }}<em>{{ d.level }}</em></div>
            <p class="dim__text">{{ d.text }}</p>
          </div>
        </div>
      </section>

      <div class="by-grid-3">
        <section class="by-card acts">
          <div class="by-card-title is-good">今日宜</div>
          <ul class="acts__list">
            <li v-for="(a, i) in data.actions?.yi" :key="i"><IconChevronRight class="acts__ico good" />{{ a }}</li>
          </ul>
        </section>
        <section class="by-card acts">
          <div class="by-card-title is-bad">今日忌</div>
          <ul class="acts__list">
            <li v-for="(a, i) in data.actions?.ji" :key="i"><IconChevronRight class="acts__ico bad" />{{ a }}</li>
          </ul>
        </section>
        <section class="by-card advice">
          <div class="by-card-title"><IconSparkles class="advice__ico" />行动建议</div>
          <p>{{ data.advice }}</p>
          <p v-if="store.disclaimer" class="advice__disc">{{ store.disclaimer }}</p>
        </section>
      </div>

      <p class="stamp">生成于 {{ (data.generatedAt || '').replace('T', ' ').slice(0, 16) }}{{ data.cached ? ' · 本地缓存' : '' }}</p>
    </template>
  </div>
</template>

<style scoped>
.hero { display: flex; gap: 22px; justify-content: space-between; flex-wrap: wrap; }
.hero__left { flex: 1 1 320px; min-width: 0; }
.hero__greet { margin: 0; font-family: var(--font-serif); font-size: calc(24px * var(--fs)); }
.hero__sub { margin: 6px 0 10px; color: var(--by-ink-2); font-size: calc(14px * var(--fs)); letter-spacing: 0.06em; }
.hero__tag { margin-left: 8px; padding: 1px 8px; border-radius: 999px; background: var(--by-accent-soft); color: var(--by-accent); font-size: 12px; }
.hero__score { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.hero__num { font-family: var(--font-serif); font-size: 26px; color: var(--by-accent); }
.hero__summary { margin: 0; line-height: 1.9; color: var(--by-ink); max-width: 62ch; }
.hero__note { margin: 12px 0 0; font-size: 12px; color: var(--by-ink-3); }
.hero__link { color: var(--by-accent); margin-left: 4px; }
.hero__right { flex: 0 0 220px; position: relative; min-height: 200px; }
.hero__mascot { position: absolute; right: 0; bottom: 0; width: 200px; height: 200px; object-fit: contain; pointer-events: none; }
.pair { display: flex; flex-direction: column; gap: var(--by-gap); }
.rel__list { margin: 0; padding-left: 18px; }
.rel__list li { font-size: calc(13px * var(--fs)); line-height: 1.85; color: var(--by-ink-2); }
.hero__chartmeta { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 12px; font-size: 12px; color: var(--by-ink-3); }
.by-card-title em { font-style: normal; margin-left: auto; font-size: 12px; color: var(--by-ink-3); letter-spacing: 0.08em; }
.alm__row { display: flex; gap: 12px; padding: 6px 0; border-bottom: 1px dashed var(--by-line); font-size: calc(13px * var(--fs)); }
.alm__row:last-child { border-bottom: none; }
.alm__row b { flex: none; width: 56px; color: var(--by-ink-3); font-weight: 500; }
.alm__yi { color: var(--by-jade); }
.alm__ji { color: var(--by-accent); }
.dimbox__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(196px, 1fr)); gap: calc(12px * var(--fs)); }
.dim { display: flex; flex-direction: column; gap: 6px; background: var(--by-bg-2); border: 1px solid var(--by-line-soft); border-radius: 12px; padding: 12px 14px; }
.dim__head { display: flex; align-items: center; justify-content: space-between; font-family: var(--font-serif); font-size: calc(16px * var(--fs)); }
.dim__score { font-family: var(--font-serif); font-size: 26px; color: var(--by-gold); }
.dim__score em { font-style: normal; font-size: 12px; color: var(--by-ink-2); margin-left: 8px; }
.dim__text { margin: 0; font-size: calc(13px * var(--fs)); line-height: 1.8; color: var(--by-ink-2); }
.lucky__grid { display: flex; flex-wrap: wrap; gap: 10px 30px; }
.lucky__item { display: flex; flex-direction: column; gap: 6px; }
.lucky__k { font-size: 12px; color: var(--by-ink-3); letter-spacing: 0.14em; }
.lucky__v { display: flex; align-items: center; gap: 6px; font-size: calc(15px * var(--fs)); }
.lucky__v.num { font-family: var(--font-serif); letter-spacing: 0.08em; }
.lucky__swatch { width: 16px; height: 16px; border-radius: 4px; border: 1px solid var(--by-line); display: inline-block; }
.lucky__alt { font-style: normal; font-size: 12px; color: var(--by-ink-3); margin-left: 8px; }
.by-grid-2 > .by-card, .by-grid-3 > .by-card, .pair > .by-card { display: flex; flex-direction: column; }
.acts__list { flex: 1; }
.lucky__reason { margin: auto 0 0; padding-top: 12px; font-size: 12px; color: var(--by-ink-3); }
.acts__list { margin: 0; padding: 0; list-style: none; }
.acts__list li { display: flex; align-items: flex-start; gap: 6px; padding: 5px 0; font-size: calc(14px * var(--fs)); line-height: 1.7; }
.acts__ico { font-size: 14px; margin-top: 3px; }
.acts__ico.good { color: var(--by-jade); }
.acts__ico.bad { color: var(--by-accent); }
.by-card-title.is-good { color: var(--by-jade); }
.by-card-title.is-bad { color: var(--by-accent); }
.advice p { margin: 0; line-height: 1.95; }
.advice__ico { color: var(--by-gold); margin-right: 6px; vertical-align: -2px; }
.advice .advice__disc { margin: auto 0 0; padding-top: 10px; font-size: 12px; color: var(--by-ink-3); }
.stamp { text-align: right; font-size: 11px; color: var(--by-ink-3); margin: 0 2px; }
.back { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; color: var(--by-ink-2); text-decoration: none; margin-left: 8px; }
.ico { vertical-align: -2px; }
@media (max-width: 860px) {
  .hero__right { flex: 0 0 100%; min-height: 150px; }
  .hero__mascot { left: 50%; right: auto; transform: translateX(-50%); width: 150px; height: 150px; }
  .dimbox__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
