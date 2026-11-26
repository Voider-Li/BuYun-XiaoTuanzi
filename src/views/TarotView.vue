<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { http, sse } from '../api/client'
import { useAppStore } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import TarotCard from '../components/TarotCard.vue'
import IconSparkles from '~icons/lucide/sparkles'
import IconShuffle from '~icons/lucide/shuffle'
import IconShieldCheck from '~icons/lucide/shield-check'
import IconHistory from '~icons/lucide/history'
import IconFeather from '~icons/lucide/feather'
import IconCheck from '~icons/lucide/check'
import IconPartyPopper from '~icons/lucide/party-popper'

type Stage = 'ask' | 'table' | 'reading'

const store = useAppStore()
const stage = ref<Stage>('ask')
const spreads = ref<any[]>([])
const deckSize = ref(78)
const question = ref('')
const spreadKey = ref('triangle')
const touchedSpread = ref(false)
const suggest = ref<any>(null)
const reversals = ref(true)

const sealed = ref<any>(null)
const tiles = ref<number[]>([])
const picks = ref<number[]>([])
const shuffling = ref(false)
const record = ref<any>(null)
const busy = ref(false)
const sealCheck = ref<any>(null)
const streamText = ref('')
const streaming = ref(false)
const glossCtrl = ref<AbortController | null>(null)
const history = ref<any[]>([])
const showHistory = ref(false)

const spread = computed(() => spreads.value.find((s) => s.key === spreadKey.value) || spreads.value[0] || null)
/** 一旦封牌，位置与张数以服务端封存的牌阵为准，本地选择不再影响这一局 */
const sealedSpread = computed(() => spreads.value.find((s) => s.key === (record.value?.spread?.key || sealed.value?.spread?.key)) || null)
const activeSpread = computed(() => sealedSpread.value || spread.value)
const need = computed(() => activeSpread.value?.count || 3)

async function loadMeta() {
  try {
    const d: any = await http.get('/tarot/spreads')
    spreads.value = d.spreads || []
    deckSize.value = d.deckSize || 78
  } catch (e: any) {
    ElMessage.error(e.message || '牌阵数据读取失败')
  }
}

async function loadHistory() {
  try {
    const d: any = await http.get(`/tarot/history?personId=${store.activePerson?.id || ''}`)
    history.value = d.items || []
  } catch {
    history.value = []
  }
}

let hintTimer: any = null
watch(question, () => {
  clearTimeout(hintTimer)
  hintTimer = setTimeout(async () => {
    const q = question.value.trim()
    if (q.length < 4) {
      suggest.value = null
      return
    }
    try {
      const d: any = await http.get(`/tarot/spreads?q=${encodeURIComponent(q)}`)
      suggest.value = d.suggest
      // 只在还没封牌前跟着问题换推荐，封完就不再多嘴，免得张数和牌阵与封存的那局不一致
      if (d.suggest?.confident && !touchedSpread.value && stage.value === 'ask') spreadKey.value = d.suggest.key
    } catch {
      suggest.value = null
    }
  }, 420)
})

/** 牌桌的视觉排列。真正的牌序在服务端封牌那一步就定了，这里只是打乱「第几叠」的观感 */
function makeTable() {
  const arr = Array.from({ length: deckSize.value }, (_, i) => i)
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = arr[i]
    arr[i] = arr[j]
    arr[j] = t
  }
  tiles.value = arr
}

function tap(tile: number) {
  const at = picks.value.indexOf(tile)
  if (at >= 0) {
    picks.value.splice(at, 1)
    return
  }
  if (picks.value.length >= need.value) {
    ElMessage.warning(`「${spread.value?.label}」只取 ${need.value} 张，先点掉一张再换`)
    return
  }
  picks.value.push(tile)
}

function reShuffle() {
  shuffling.value = true
  makeTable()
  setTimeout(() => {
    shuffling.value = false
  }, 620)
}

async function seal() {
  const q = question.value.trim()
  if (q.length < 4) return ElMessage.warning('问题写具体一点，至少 4 个字')
  clearTimeout(hintTimer)
  busy.value = true
  try {
    const d: any = await http.post('/tarot/seal', { personId: store.activePerson?.id, question: q, spreadKey: spreadKey.value, reversals: reversals.value })
    if (d.done) {
      record.value = d.record
      stage.value = 'reading'
      sealCheck.value = null
      loadHistory()
      return ElMessage.info('这个问题今天已经占过了，取回封存的那一局')
    }
    sealed.value = d
    picks.value = []
    makeTable()
    stage.value = 'table'
  } catch (e: any) {
    ElMessage.error(e.message || '封牌失败')
  } finally {
    busy.value = false
  }
}

async function reveal() {
  if (picks.value.length !== need.value) return ElMessage.warning(`还差 ${need.value - picks.value.length} 张`)
  busy.value = true
  try {
    record.value = await http.post('/tarot/reveal', { key: sealed.value.key, picks: picks.value })
    stage.value = 'reading'
    sealCheck.value = null
    loadHistory()
  } catch (e: any) {
    ElMessage.error(e.message || '翻牌失败')
  } finally {
    busy.value = false
  }
}

function askAgain() {
  stage.value = 'ask'
  record.value = null
  sealed.value = null
  picks.value = []
  sealCheck.value = null
  streamText.value = ''
}

async function loadRecord(key: string) {
  try {
    const d: any = await http.get(`/tarot/record?key=${encodeURIComponent(key)}`)
    if (!d) return ElMessage.warning('这局记录不在了')
    record.value = d
    question.value = d.question || question.value
    sealCheck.value = null
    streamText.value = ''
    showHistory.value = false
    stage.value = 'reading'
  } catch (e: any) {
    ElMessage.error(e.message || '读取失败')
  }
}

async function verify() {
  if (!record.value?.key) return
  try {
    sealCheck.value = await http.get(`/tarot/verify?key=${encodeURIComponent(record.value.key)}`)
    if (sealCheck.value.match) ElMessage.success('与封牌时的牌序一致')
    else ElMessage.error('牌序对不上，请勿改档')
  } catch (e: any) {
    ElMessage.error(e.message || '复核失败')
  }
}

async function glossRun() {
  if (!record.value?.key) return
  if (!store.aiReady) return ElMessage.warning('按语需要 AI 接口；本地解读不依赖它，可以先看结构化结果')
  streaming.value = true
  streamText.value = ''
  glossCtrl.value = new AbortController()
  try {
    await sse(
      '/tarot/stream',
      { key: record.value.key },
      {
        onDelta: (t) => {
          streamText.value += t
        },
        onDone: (rec) => {
          record.value = rec
          streamText.value = ''
        },
        onError: (e) => ElMessage.error(e.message || '按语生成失败')
      },
      glossCtrl.value.signal
    )
  } catch (e: any) {
    if (e.name !== 'AbortError') ElMessage.error(e.message || '网络中断，可重试')
  } finally {
    streaming.value = false
    glossCtrl.value = null
  }
}

onMounted(() => {
  loadMeta()
  loadHistory()
})
onBeforeUnmount(() => glossCtrl.value?.abort())
</script>

<template>
  <div class="by-page">
    <PageHead
      title="塔罗占卜"
      :subtitle="store.activePerson ? `问卜：${store.activePerson.name}｜牌由本地随机引擎发出，抽定即封存` : '未选人物，按匿名局记录'"
      :add="false"
      @change="loadHistory"
    >
      <template #extra>
        <span class="ta-stamp"><IconPartyPopper class="ta-stamp__ico" />纯属娱乐</span>
      </template>
    </PageHead>

    <!-- 一问 -->
    <section v-if="stage === 'ask'" class="by-card">
      <div class="by-card-title">先想清楚要问什么</div>
      <el-input v-model="question" type="textarea" :rows="3" maxlength="200" show-word-limit placeholder="例：我在考虑换工作，现在是合适的时机吗？" />
      <p class="ta-tip">
        具体、可行动、带上时间范围的问题，牌面更好读。「我的未来怎么样」这类问题塔罗答不了，换成「这三个月我该往哪边使劲」。
      </p>
      <div class="ta-quick">
        <button v-for="s in spreads.filter((x) => x.example).slice(0, 4)" :key="s.key" class="ta-chip" @click="question = s.example">
          {{ s.example }}
        </button>
      </div>
    </section>

    <section v-if="stage === 'ask'" class="by-card">
      <div class="by-card-title">
        选牌阵<em v-if="suggest?.confident" class="ta-badge"><IconSparkles class="ta-badge__ico" />按问题推荐：{{ spreads.find((x) => x.key === suggest.key)?.label }}</em>
      </div>
      <div class="ta-spreads">
        <button
          v-for="s in spreads"
          :key="s.key"
          class="ta-spread"
          :class="{ 'is-on': s.key === spreadKey }"
          @click="spreadKey = s.key; touchedSpread = true"
        >
          <span class="ta-spread__n">{{ s.count }}</span>
          <span class="ta-spread__l">{{ s.label }}</span>
          <span class="ta-spread__h">{{ s.hint }}</span>
        </button>
      </div>
      <div class="ta-ops">
        <div class="ta-ops__rev">
          <span>看正逆位</span>
          <el-switch v-model="reversals" />
          <span class="ta-ops__hint">关掉后只读牌面与位置</span>
        </div>
        <el-button type="primary" :loading="busy" @click="seal">
          <IconShuffle class="ico" />封牌
        </el-button>
      </div>
    </section>

    <!-- 一抽 -->
    <template v-if="stage === 'table' && sealed">
      <section class="by-card ta-table-head">
        <div>
          <div class="ta-table-head__t">牌已封好，尚未现形</div>
          <p class="ta-table-head__d">
            种子 <code>{{ sealed.seedShort }}…</code> · 个人因子 <code>{{ sealed.factor || '匿名' }}</code> · 已洗定的牌序即刻生效，你点哪一张都不会改变分布，也刷不出想要的牌。
          </p>
        </div>
        <div class="ta-table-head__r">
          <span class="ta-count">已选 {{ picks.length }} / {{ need }}</span>
          <el-button plain size="small" @click="reShuffle">洗一下（演出）</el-button>
          <el-button plain size="small" @click="askAgain">返回改问题</el-button>
        </div>
      </section>

      <section class="by-card">
        <div class="by-card-title">
          凭感觉点 {{ need }} 张
          <em v-if="picks.length === need" class="ta-badge ta-badge--ok"><IconCheck class="ta-badge__ico" />可以翻牌了</em>
        </div>
        <div class="ta-felt" :class="{ 'is-shuffling': shuffling }">
          <button
            v-for="(tile, slot) in tiles"
            :key="tile"
            class="ta-slot"
            :class="{ 'is-picked': picks.includes(tile) }"
            :style="{ '--order': slot }"
            :disabled="picks.length >= need && !picks.includes(tile)"
            @click="tap(tile)"
          >
            <TarotCard mode="back" size="sm" />
            <span v-if="picks.includes(tile)" class="ta-slot__n">{{ picks.indexOf(tile) + 1 }}</span>
          </button>
        </div>
        <div class="ta-reveal">
          <p class="ta-reveal__pos">
            <span v-for="(p, i) in activeSpread?.positions || []" :key="p.key" class="ta-pos">
              <b>{{ i + 1 }}</b>{{ p.label }}
            </span>
          </p>
          <el-button type="primary" :loading="busy" :disabled="picks.length !== need" @click="reveal">翻牌</el-button>
        </div>
      </section>
    </template>

    <!-- 一读 -->
    <template v-if="stage === 'reading' && record">
      <section class="by-card ta-cards">
        <div class="by-card-title">{{ record.spread.label }} · {{ record.cards.length }} 张</div>
        <div class="ta-cards__grid">
          <div v-for="c in record.cards" :key="c.i" class="ta-cell">
            <TarotCard mode="face" size="md" :card="c" />
            <div class="ta-cell__pos">{{ c.positionLabel }}</div>
            <div class="ta-cell__lens">{{ c.lens }}</div>
          </div>
        </div>
      </section>

      <div class="by-grid-2">
        <section class="by-card">
          <div class="by-card-title">这局在说什么</div>
          <p class="ta-para">{{ record.summary }}</p>
          <p v-if="record.verdict" class="ta-verdict">
            <b>{{ record.verdict.answer }}</b>{{ record.verdict.note }}
          </p>
        </section>
        <section class="by-card">
          <div class="by-card-title">牌面结构</div>
          <ul class="ta-struct">
            <li><span>大牌</span><b>{{ record.structure.majors }}</b><em>阶段性的力量</em></li>
            <li><span>小牌</span><b>{{ record.structure.minors }}</b><em>具体的人事</em></li>
            <li><span>逆位</span><b>{{ record.structure.revCount }}</b><em>{{ record.reversals ? '延迟与内部消耗' : '未启用' }}</em></li>
          </ul>
          <div v-if="record.structure.suits.length" class="ta-bars">
            <div v-for="s in record.structure.suits" :key="s.key" class="ta-bar">
              <span class="ta-bar__k">{{ s.cn }}</span>
              <span class="ta-bar__t"><i :style="{ width: (s.count / record.cards.length) * 100 + '%' }"></i></span>
              <span class="ta-bar__v">{{ s.count }}</span>
            </div>
          </div>
          <p v-if="record.structure.dominant" class="ta-note">主花色{{ record.structure.dominant.cn }}，重点在{{ record.structure.dominant.field }}。</p>
        </section>
      </div>

      <section class="by-card">
        <div class="by-card-title">逐张读</div>
        <ol class="ta-list">
          <li v-for="c in record.cards" :key="c.i">
            <div class="ta-list__h">
              <b>{{ c.positionLabel }}</b>
              <span class="ta-list__card">{{ c.name }}<em>{{ c.reversed ? '逆位' : '正位' }}</em></span>
              <span class="ta-list__kw">{{ c.kw }}</span>
            </div>
            <p class="ta-list__ask"><IconFeather class="ta-list__ico" />这一格在问：{{ c.positionAsk }}</p>
            <p class="ta-list__m">{{ c.meaning }}</p>
          </li>
        </ol>
      </section>

      <div class="by-grid-2">
        <section class="by-card">
          <div class="by-card-title">牌与牌的关系</div>
          <ul class="ta-rel">
            <li v-for="(r, i) in record.relations" :key="i">{{ r }}</li>
          </ul>
        </section>
        <section v-if="record.chartEcho" class="by-card">
          <div class="by-card-title">与命盘的呼应<em class="ta-mini">娱乐向取象</em></div>
          <p class="ta-note">{{ record.chartEcho.note }}</p>
          <ul class="ta-rel">
            <li v-for="(h, i) in record.chartEcho.hits" :key="i" :class="`tone-${h.tone}`">{{ h.text }}</li>
            <li v-if="!record.chartEcho.hits.length" class="ta-none">这局的五行与你的喜用忌没有明显重叠，按牌面本身读就好。</li>
          </ul>
          <p v-if="record.chartEcho.hints?.length" class="ta-note">{{ record.chartEcho.hints.join('；') }}</p>
        </section>
        <section v-else class="by-card">
          <div class="by-card-title">与命盘的呼应</div>
          <p class="ta-note">这局是匿名局，没有对照的命盘。选一个人物再问，就能看牌面花色与喜用忌的关系。</p>
        </section>
      </div>

      <section class="by-card">
        <div class="by-card-title">接下来做一件具体的事</div>
        <ul class="ta-act">
          <li v-for="(a, i) in record.actions" :key="i"><b>{{ i + 1 }}</b>{{ a }}</li>
        </ul>
        <p class="ta-tip">牌只给方向，做完才算数。同一件事不必反复占。</p>
      </section>

      <section class="by-card">
        <div class="by-card-title">小团子按语<em class="ta-mini">选填，需要 AI 接口</em></div>
        <p v-if="record.gloss" class="ta-gloss">{{ record.gloss }}<span v-if="record.glossModel" class="ta-gloss__by">（{{ record.glossModel }} 生成）</span></p>
        <pre v-else-if="streamText" class="ta-gloss ta-gloss--live">{{ streamText }}<i class="caret"></i></pre>
        <div v-if="streaming" class="ta-ops2">
          <el-button @click="glossCtrl?.abort()">停止</el-button>
        </div>
        <div v-else class="ta-ops2">
          <el-button v-if="!record.gloss" type="primary" plain :disabled="!store.aiReady" @click="glossRun">让它把这局串成一段话</el-button>
          <span v-if="record.gloss" class="ta-note">已生成，本地留存。牌面结构以上都由规则引擎决定，这段只是文字串联。</span>
        </div>
      </section>

      <section class="by-card ta-seal">
        <div>
          <div class="by-card-title">封存与复核</div>
          <p class="ta-seal__line">
            种子 <code>{{ record.seed?.short }}…</code> · 抽牌 {{ (record.sealedAt || record.at || '').replace('T', ' ').slice(0, 16) }} · 牌位 {{ (record.picks || []).join(' / ') }}
          </p>
          <p v-if="sealCheck" class="ta-seal__ver" :class="sealCheck.match ? 'tone-good' : 'tone-warn'">
            {{ sealCheck.match ? '复核通过：用存档种子重算，牌序与牌面逐张一致。' : '复核不一致，存档可能被改动过。' }}
          </p>
        </div>
        <div class="ta-seal__r">
          <el-button plain @click="verify"><IconShieldCheck class="ico" />复核这局</el-button>
          <el-button plain @click="askAgain">换个问题重抽</el-button>
        </div>
      </section>

      <section class="by-card">
        <div class="by-card-title ta-hist__t" @click="showHistory = !showHistory">
          <IconHistory class="ico" />历史牌局<em class="ta-mini">{{ history.length }} 局</em>
        </div>
        <ul v-if="showHistory" class="ta-hist">
          <li v-for="h in history" :key="h.key">
            <button class="ta-hist__b" @click="loadRecord(h.key)">
              <span class="ta-hist__q">{{ h.question }}</span>
              <span class="ta-hist__c">{{ h.cards }}</span>
            </button>
            <span class="ta-hist__d">{{ (h.at || '').slice(5, 10) }}</span>
          </li>
          <li v-if="!history.length" class="ta-none">还没有记录。</li>
        </ul>
      </section>

      <p class="ta-disc">{{ record.disclaimer }}</p>
    </template>
  </div>
</template>

<style scoped>
.ta-stamp { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px; background: color-mix(in srgb, var(--by-gold) 14%, transparent); color: var(--by-gold); font-size: 12px; letter-spacing: 0.1em; border: 1px solid color-mix(in srgb, var(--by-gold) 26%, transparent); }
.ta-stamp__ico { font-size: 13px; }
.ico { margin-right: 6px; font-size: 14px; vertical-align: -2px; }
.ta-tip { margin: 10px 0 0; font-size: calc(12.5px * var(--fs)); line-height: 1.8; color: var(--by-ink-3); }
.ta-quick { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.ta-chip { border: 1px dashed var(--by-line); background: var(--by-bg-2); color: var(--by-ink-2); border-radius: 999px; padding: 5px 12px; font-size: 12px; cursor: pointer; transition: 0.16s; font-family: inherit; }
.ta-chip:hover { color: var(--by-accent); border-color: color-mix(in srgb, var(--by-accent) 45%, transparent); }
.ta-badge { display: inline-flex; align-items: center; gap: 4px; margin-left: 10px; padding: 2px 9px; border-radius: 999px; font-size: 11.5px; font-style: normal; letter-spacing: 0.04em; background: color-mix(in srgb, var(--by-jade) 14%, transparent); color: var(--by-jade); }
.ta-badge__ico { font-size: 12px; }
.ta-badge--ok { background: color-mix(in srgb, var(--by-accent) 14%, transparent); color: var(--by-accent); }
.ta-mini { font-style: normal; font-size: 11.5px; color: var(--by-ink-3); margin-left: 8px; }

.ta-spreads { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.ta-spread { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; text-align: left; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--by-line); background: var(--by-bg-2); color: var(--by-ink-2); cursor: pointer; transition: 0.16s; font-family: inherit; }
.ta-spread:hover { border-color: color-mix(in srgb, var(--by-gold) 40%, var(--by-line)); }
.ta-spread.is-on { border-color: var(--by-accent); background: var(--by-accent-soft); color: var(--by-ink); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--by-accent) 20%, transparent); }
.ta-spread__n { position: absolute; top: 10px; right: 12px; font-family: var(--font-serif); font-size: 15px; color: var(--by-gold); }
.ta-spread__l { font-family: var(--font-serif); font-size: calc(14.5px * var(--fs)); color: var(--by-ink); }
.ta-spread__h { font-size: 12px; line-height: 1.6; color: var(--by-ink-3); }

.ta-ops { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-top: 14px; }
.ta-ops__rev { display: flex; align-items: center; gap: 10px; font-size: calc(13px * var(--fs)); color: var(--by-ink-2); }
.ta-ops__hint { font-size: 12px; color: var(--by-ink-3); }
.ta-ops2 { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 10px; }

.ta-table-head { display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.ta-table-head__t { font-family: var(--font-serif); font-size: calc(17px * var(--fs)); color: var(--by-ink); }
.ta-table-head__d { margin: 6px 0 0; font-size: 12px; line-height: 1.8; color: var(--by-ink-3); max-width: 62ch; }
.ta-table-head__r { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ta-count { font-size: 12.5px; color: var(--by-gold); font-family: var(--font-serif); }
code { font-family: var(--font-serif); font-size: 12px; color: var(--by-jade); background: color-mix(in srgb, var(--by-jade) 10%, transparent); padding: 1px 5px; border-radius: 5px; }

.ta-felt { display: grid; grid-template-columns: repeat(auto-fill, minmax(56px, 1fr)); gap: 8px; }
.ta-slot { position: relative; padding: 0; border: none; background: none; cursor: pointer; border-radius: 9px; transition: transform 0.18s, filter 0.18s; }
.ta-slot:disabled { cursor: default; }
.ta-slot.is-picked { transform: translateY(-7px); }
.ta-slot.is-picked :deep(.tc) { border-color: var(--by-accent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--by-accent) 45%, transparent), 0 6px 14px rgba(0, 0, 0, 0.22); }
.ta-slot__n { position: absolute; top: -6px; right: -4px; width: 18px; height: 18px; display: grid; place-items: center; border-radius: 50%; background: var(--by-accent); color: #fff; font-size: 11px; }
.ta-felt.is-shuffling .ta-slot { animation: ta-shuffle 620ms cubic-bezier(0.4, 0, 0.2, 1) both; animation-delay: calc(var(--order) * 3ms); }
@keyframes ta-shuffle {
  0% { transform: translate3d(0, 0, 0) rotate(0deg); }
  35% { transform: translate3d(6px, -9px, 0) rotate(-4deg); }
  70% { transform: translate3d(-5px, 5px, 0) rotate(3deg); }
  100% { transform: translate3d(0, 0, 0) rotate(0deg); }
}
.ta-reveal { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--by-line); }
.ta-reveal__pos { display: flex; flex-wrap: wrap; gap: 8px 14px; margin: 0; font-size: 12px; color: var(--by-ink-3); }
.ta-pos b { display: inline-grid; place-items: center; width: 16px; height: 16px; margin-right: 5px; border-radius: 50%; background: var(--by-bg-2); color: var(--by-gold); font-size: 11px; font-weight: 500; }

.ta-cards__grid { display: flex; flex-wrap: wrap; gap: 14px 12px; }
.ta-cell { width: 106px; text-align: center; }
.ta-cell__pos { margin-top: 7px; font-family: var(--font-serif); font-size: calc(13px * var(--fs)); color: var(--by-ink); }
.ta-cell__lens { font-size: 11px; color: var(--by-ink-3); letter-spacing: 0.12em; }

.ta-para { margin: 0; line-height: 1.95; color: var(--by-ink-2); }
.ta-verdict { margin: 10px 0 0; padding: 10px 12px; border-radius: 10px; background: var(--by-bg-2); font-size: calc(13px * var(--fs)); line-height: 1.8; color: var(--by-ink-2); }
.ta-verdict b { font-family: var(--font-serif); color: var(--by-accent); margin-right: 8px; }
.ta-struct { list-style: none; margin: 0; padding: 0; display: flex; gap: 10px; }
.ta-struct li { flex: 1; background: var(--by-bg-2); border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.ta-struct span { font-size: 12px; color: var(--by-ink-3); }
.ta-struct b { font-family: var(--font-serif); font-size: 20px; color: var(--by-gold); }
.ta-struct em { font-style: normal; font-size: 11px; color: var(--by-ink-3); }
.ta-bars { margin-top: 12px; display: flex; flex-direction: column; gap: 6px; }
.ta-bar { display: grid; grid-template-columns: 40px 1fr 22px; align-items: center; gap: 10px; font-size: 12px; color: var(--by-ink-3); }
.ta-bar__t { height: 6px; border-radius: 999px; background: var(--by-bg-2); overflow: hidden; }
.ta-bar__t i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--by-jade), var(--by-gold)); }
.ta-bar__v { text-align: right; font-family: var(--font-serif); color: var(--by-ink-2); }
.ta-note { margin: 10px 0 0; font-size: 12px; line-height: 1.8; color: var(--by-ink-3); }

.ta-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.ta-list li { padding: 12px 0; border-bottom: 1px dashed var(--by-line); }
.ta-list li:last-child { border-bottom: none; }
.ta-list__h { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.ta-list__h b { font-family: var(--font-serif); font-size: calc(14.5px * var(--fs)); color: var(--by-accent); }
.ta-list__card { font-family: var(--font-serif); font-size: calc(14px * var(--fs)); color: var(--by-ink); }
.ta-list__card em { font-style: normal; font-size: 11px; color: var(--by-ink-3); margin-left: 5px; }
.ta-list__kw { font-size: 12px; color: var(--by-gold); }
.ta-list__ask { display: flex; align-items: center; gap: 6px; margin: 6px 0 0; font-size: 12px; color: var(--by-ink-3); }
.ta-list__ico { font-size: 12px; color: var(--by-jade); }
.ta-list__m { margin: 6px 0 0; font-size: calc(13.5px * var(--fs)); line-height: 1.9; color: var(--by-ink-2); }

.ta-rel { margin: 10px 0 0; padding-left: 18px; font-size: calc(13px * var(--fs)); line-height: 1.9; color: var(--by-ink-2); }
.ta-rel:first-of-type { margin-top: 0; }
.ta-rel li { margin-bottom: 6px; }
.ta-rel li.tone-good { color: var(--by-jade); }
.ta-rel li.tone-warn { color: var(--by-danger); }
.ta-none { list-style: none; color: var(--by-ink-3); font-size: 12.5px; }
.ta-act { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 9px; }
.ta-act li { display: flex; gap: 10px; align-items: flex-start; font-size: calc(13.5px * var(--fs)); line-height: 1.85; color: var(--by-ink-2); }
.ta-act b { flex: none; width: 20px; height: 20px; margin-top: 2px; display: grid; place-items: center; border-radius: 7px; background: var(--by-accent-soft); color: var(--by-accent); font-size: 11.5px; font-family: var(--font-serif); }
.ta-gloss { margin: 0; white-space: pre-wrap; font-family: inherit; font-size: calc(13.5px * var(--fs)); line-height: 1.95; color: var(--by-ink-2); }
.ta-gloss__by { color: var(--by-ink-3); font-size: 11px; }
.ta-gloss--live { max-height: 46vh; overflow: auto; }
.caret { display: inline-block; width: 2px; height: 1em; background: var(--by-accent); vertical-align: -2px; animation: ta-blink 1s steps(1) infinite; }
@keyframes ta-blink { 50% { opacity: 0; } }

.ta-seal { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.ta-seal__line { margin: 0; font-size: 12px; color: var(--by-ink-3); line-height: 1.9; }
.ta-seal__ver { margin: 6px 0 0; font-size: 12.5px; }
.ta-seal__ver.tone-good { color: var(--by-jade); }
.ta-seal__ver.tone-warn { color: var(--by-danger); }
.ta-seal__r { display: flex; gap: 10px; flex-wrap: wrap; }

.ta-hist__t { cursor: pointer; }
.ta-hist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.ta-hist li { display: flex; align-items: center; gap: 10px; border-bottom: 1px dashed var(--by-line); }
.ta-hist li:last-child { border-bottom: none; }
.ta-hist__b { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 9px 0; background: none; border: none; cursor: pointer; font-family: inherit; text-align: left; }
.ta-hist__q { font-size: calc(13px * var(--fs)); color: var(--by-ink); }
.ta-hist__c { font-size: 11.5px; color: var(--by-ink-3); font-family: var(--font-serif); }
.ta-hist__d { font-size: 11px; color: var(--by-ink-3); flex: none; }
.ta-disc { margin: 0 2px; font-size: 12px; line-height: 1.8; color: var(--by-ink-3); text-align: center; }

@media (max-width: 1080px) {
  .ta-spreads { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 860px) {
  .ta-spreads { grid-template-columns: 1fr; }
  .ta-felt { grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 6px; }
  .ta-cards__grid { gap: 12px 12px; }
  .ta-cell { width: calc((100% - 24px) / 3); }
}
</style>
