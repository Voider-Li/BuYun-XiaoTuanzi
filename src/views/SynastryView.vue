<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { http, sse } from '../api/client'
import { useAppStore, type Person } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import ScoreDonut from '../components/ScoreDonut.vue'
import StarRating from '../components/StarRating.vue'
import SidePicker from '../components/SidePicker.vue'
import OracleLoading from '../components/OracleLoading.vue'
import IconUsers from '~icons/lucide/users'

function blankDraft(): Person {
  return { name: '', gender: 'male', calendarType: 'solar', leapMonth: false, birth: { year: 1995, month: 1, day: 1, hour: 12, minute: 0 } }
}

const store = useAppStore()
const sideA = ref<'saved' | 'draft'>('saved')
const sideB = ref<'saved' | 'draft'>('saved')
const idA = ref<string>('')
const idB = ref<string>('')
const draftA = ref<Person>(blankDraft())
const draftB = ref<Person>(blankDraft())

const preview = ref<any>(null)
const record = ref<any>(null)
const streamText = ref('')
const running = ref(false)
const previewing = ref(false)
const ctrl = ref<AbortController | null>(null)

const specA = computed(() => (sideA.value === 'saved' ? { personId: idA.value } : { draft: draftA.value }))
const specB = computed(() => (sideB.value === 'saved' ? { personId: idB.value } : { draft: draftB.value }))

const readyA = computed(() => (sideA.value === 'saved' ? !!idA.value : !!draftA.value.name && draftA.value.birth.year > 1900))
const readyB = computed(() => (sideB.value === 'saved' ? !!idB.value : !!draftB.value.name && draftB.value.birth.year > 1900))
const bothReady = computed(() => readyA.value && readyB.value)
const bothSaved = computed(() => sideA.value === 'saved' && sideB.value === 'saved' && !!idA.value && !!idB.value)

let timer: any = null
watch([specA, specB, sideA, sideB, idA, idB], () => {
  clearTimeout(timer)
  timer = setTimeout(doPreview, 380)
})

async function doPreview() {
  if (!bothReady.value) {
    preview.value = null
    return
  }
  previewing.value = true
  try {
    preview.value = await http.post('/synastry/preview', { a: specA.value, b: specB.value })
  } catch (e: any) {
    preview.value = null
    ElMessage.error(e.message || '排盘失败')
  } finally {
    previewing.value = false
  }
  if (bothSaved.value) {
    try {
      record.value = await http.get(`/synastry/cached?a=${idA.value}&b=${idB.value}`)
    } catch {
      record.value = null
    }
  } else {
    record.value = null
  }
}

async function generate(refresh = false) {
  if (!bothReady.value) return ElMessage.warning('请先把两个人的信息填完整')
  if (!store.aiReady) return ElMessage.warning('合盘解读需要 AI 接口，请先到设置里配置')
  running.value = true
  streamText.value = ''
  record.value = null
  ctrl.value = new AbortController()
  try {
    await sse(
      '/synastry/stream',
      { a: specA.value, b: specB.value, refresh },
      {
        onDelta: (t) => { streamText.value += t },
        onDone: (rec) => { record.value = rec; streamText.value = '' },
        onError: (e) => ElMessage.error(e.message || '生成失败')
      },
      ctrl.value.signal
    )
  } catch (e: any) {
    if (e.name !== 'AbortError') ElMessage.error(e.message || '网络中断，可重试')
  } finally {
    running.value = false
    ctrl.value = null
  }
}

function swap() {
  const s = sideA.value
  const i = idA.value
  const d = draftA.value
  sideA.value = sideB.value
  idA.value = idB.value
  draftA.value = draftB.value
  sideB.value = s
  idB.value = i
  draftB.value = d
}

onMounted(() => {
  idA.value = store.activePerson?.id || store.people[0]?.id || ''
  idB.value = store.people.find((p) => p.id !== idA.value)?.id || ''
  doPreview()
})

const syn = computed(() => preview.value?.synastry || null)
const parsed = computed(() => record.value?.parsed || null)
const savedNote = computed(() => (bothSaved.value ? '两人都已是存档人物，结果会缓存在本地。' : '含临时填写的信息，本次结果不会写入档案。'))
</script>

<template>
  <div class="by-page by-solid">
    <PageHead title="二人合盘" :subtitle="savedNote" :person="false" />

    <div class="sides">
      <SidePicker
        title="甲方"
        v-model:mode="sideA"
        v-model:person-id="idA"
        v-model:draft="draftA"
        :people="store.people"
        :chart="preview?.a && bothReady ? preview.a : null"
      />
      <SidePicker
        title="乙方"
        v-model:mode="sideB"
        v-model:person-id="idB"
        v-model:draft="draftB"
        :people="store.people"
        :chart="preview?.b && bothReady ? preview.b : null"
      />
    </div>

    <div class="ops">
      <el-button plain @click="swap">交换两人</el-button>
      <el-button v-if="!running" type="primary" :disabled="!bothReady" @click="generate(true)">
        <IconUsers class="ico" />{{ record ? '重新生成解读' : '生成合盘解读' }}
      </el-button>
      <el-button v-else @click="ctrl?.abort()">停止</el-button>
      <span v-if="previewing" class="ops__hint">排盘中…</span>
      <span v-else-if="!bothReady" class="ops__hint">把两人信息补齐后即可看盘。</span>
    </div>

    <section v-if="syn" class="by-card ring">
      <ScoreDonut :score="syn.score" :label="syn.level" :size="168" />
      <div class="ring__text">
        <h3>{{ syn.level }}<StarRating :stars="syn.stars" :size="15" /></h3>
        <p class="ring__role">
          甲方视乙方为{{ syn.role?.aSeesB }}（{{ syn.role?.aSeesBText }}），乙方视甲方为{{ syn.role?.bSeesA }}（{{ syn.role?.bSeesAText }}）。
        </p>
        <ul class="ring__notes">
          <li v-for="(n, i) in syn.notes" :key="i">{{ n }}</li>
        </ul>
        <p v-if="syn.sharedYongShen?.length" class="ring__share">两人喜用合看：{{ syn.sharedYongShen.join('、') }}</p>
      </div>
    </section>

    <section v-if="syn?.dims?.length" class="by-card">
      <div class="by-card-title">分项缘分</div>
      <table class="by-md dt">
        <thead><tr><th>维度</th><th>分</th><th>简评</th></tr></thead>
        <tbody>
          <tr v-for="d in syn.dims" :key="d.key || d.label">
            <td class="dt__k">{{ d.label }}</td>
            <td class="dt__s">{{ Math.round(d.score) }}</td>
            <td>{{ d.note }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <OracleLoading v-if="running && !streamText" text="小团子正在比对两造…" />

    <section v-if="running && streamText" class="by-card stream">
      <div class="by-card-title">正在生成</div>
      <pre class="stream__text">{{ streamText }}<i class="caret"></i></pre>
    </section>

    <template v-if="record && !running">
      <section v-if="parsed" class="by-card">
        <div class="by-card-title">性格对照</div>
        <table class="by-md dt">
          <thead><tr><th>维度</th><th>甲方</th><th>乙方</th><th>差异与互补</th></tr></thead>
          <tbody>
            <tr v-for="t in parsed.traits" :key="t.label">
              <td class="dt__k">{{ t.label }}</td><td>{{ t.a }}</td><td>{{ t.b }}</td><td>{{ t.mix }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <div class="by-grid-2">
        <section v-if="parsed?.comm" class="by-card"><div class="by-card-title">沟通之道</div><p class="para">{{ parsed.comm }}</p></section>
        <section v-if="parsed?.conflict" class="by-card"><div class="by-card-title">冲突化解</div><p class="para">{{ parsed.conflict }}</p></section>
      </div>

      <section v-if="parsed?.growth" class="by-card"><div class="by-card-title">共同成长</div><p class="para">{{ parsed.growth }}</p></section>

      <section v-if="record.days?.length" class="by-card">
        <div class="by-card-title">未来八天合盘评分</div>
        <table class="by-md dt">
          <thead><tr><th>日期</th><th>干支</th><th>评分</th><th>简评</th></tr></thead>
          <tbody>
            <tr v-for="d in record.days" :key="d.date">
              <td class="dt__k">{{ d.date }}</td>
              <td>{{ d.ganzhi }}</td>
              <td :class="['dt__s', d.score >= 70 ? 'hi' : d.score < 50 ? 'lo' : '']">{{ Math.round(d.score) }}</td>
              <td>{{ d.note || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-if="parsed?.advice?.length" class="by-card">
        <div class="by-card-title">综合建议</div>
        <ul class="adv"><li v-for="(a, i) in parsed.advice" :key="i">{{ a }}</li></ul>
      </section>

      <p class="stamp">生成于 {{ (record.createdAt || '').replace('T', ' ').slice(0, 16) }}{{ record.cached ? ' · 本地缓存' : '' }}</p>
      <p class="disc">{{ record.disclaimer || store.disclaimer }}</p>
    </template>
  </div>
</template>

<style scoped>
.sides { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: var(--by-gap); }
.ops { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.ops__hint { font-size: 12px; color: var(--by-ink-3); }
.ico { margin-right: 6px; vertical-align: -2px; }
.ring { display: flex; gap: 24px; align-items: center; flex-wrap: wrap; }
.ring__text { flex: 1 1 320px; min-width: 0; }
.ring__text h3 { margin: 0 0 6px; font-family: var(--font-serif); font-size: calc(20px * var(--fs)); display: flex; align-items: center; gap: 12px; }
.ring__role { margin: 0 0 8px; color: var(--by-ink); line-height: 1.8; }
.ring__notes { margin: 0; padding-left: 18px; color: var(--by-ink-2); font-size: calc(13px * var(--fs)); line-height: 1.8; }
.ring__share { margin: 8px 0 0; font-size: 12px; color: var(--by-jade); }
.dt { width: 100%; }
.dt__k { font-family: var(--font-serif); white-space: nowrap; }
.dt__s { font-family: var(--font-serif); color: var(--by-gold); }
.dt__s.hi { color: var(--by-accent); }
.dt__s.lo { color: var(--by-ink-3); }
.para { margin: 0; line-height: 1.95; }
.stream__text { white-space: pre-wrap; font-family: inherit; font-size: 14px; line-height: 1.9; margin: 0; color: var(--by-ink-2); max-height: 50vh; overflow: auto; }
.caret { display: inline-block; width: 2px; height: 1em; background: var(--by-accent); vertical-align: -2px; animation: blink 1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
.adv { margin: 0; padding-left: 20px; line-height: 1.95; }
.stamp { text-align: right; font-size: 11px; color: var(--by-ink-3); margin: 10px 2px 0; }
.disc { font-size: 12px; color: var(--by-ink-3); line-height: 1.8; }
</style>
