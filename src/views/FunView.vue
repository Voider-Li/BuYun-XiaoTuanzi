<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { http } from '../api/client'
import { useAppStore } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import OracleLoading from '../components/OracleLoading.vue'
import EmptyState from '../components/EmptyState.vue'
import IconPartyPopper from '~icons/lucide/party-popper'
import IconTimer from '~icons/lucide/timer'
import mascot from '../assets/xiaotuanzi.png'

const store = useAppStore()
const data = ref<any>(null)
const loading = ref(false)
const today = ref(store.today || new Date().toISOString().slice(0, 10))

/** 吉时倒计时：服务端给分钟数，本地按秒走表，走完了再问一次服务端 */
const endAt = ref(0)
const remain = ref('')
let timer: number | undefined

const person = computed(() => store.activePerson)
const headline = computed(() => data.value?.headline || {})
const groups = computed(() => data.value?.groups || [])

const dateLine = computed(() => {
  const d = data.value
  if (!d) return today.value
  return `${d.ganzhi}日 · 星期${d.weekdayCn}${d.lunarText ? ' · ' + d.lunarText : ''}`
})

const badge = computed(() => {
  const d = data.value
  if (!d) return ''
  return `${d.shiShen}主事 · 今日取${d.todayWx} · 吉方${d.goodDir} · 忌${d.avoidWx}居${d.badDir}`
})
const countdownText = computed(() => {
  const c = headline.value.countdown
  if (!c) return ''
  if (c.state === 'now') return `吉时进行中，还剩 ${remain.value}`
  if (c.state === 'next') return `还有 ${remain.value} 进入${c.zhi}时（${c.span}）`
  return `今日吉时已过，距明天${c.zhi}时（${c.span}）还有 ${remain.value}`
})

function tick() {
  const ms = endAt.value - Date.now()
  if (ms <= 0) {
    remain.value = '00:00'
    load()
    return
  }
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  remain.value = h > 0 ? `${h} 小时 ${mm} 分` : `${mm}:${ss}`
}

async function load() {
  const p = person.value
  if (!p?.id) {
    data.value = null
    return
  }
  loading.value = true
  try {
    const d = await http.get(`/fun/daily?personId=${p.id}&date=${today.value}`)
    data.value = d
    endAt.value = Date.now() + (d.headline?.countdown?.minutes || 0) * 60000
    tick()
  } catch (e: any) {
    ElMessage.error(e.message || '趣占生成失败')
    data.value = null
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  timer = window.setInterval(tick, 1000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="by-page">
    <PageHead title="趣占" :subtitle="dateLine" :add="false" :loading="loading" @change="load">
      <template #extra>
        <span class="fun-stamp"><IconPartyPopper class="fun-stamp__ico" />纯属娱乐</span>
      </template>
    </PageHead>

    <EmptyState
      v-if="!person"
      text="还没有人物档案"
      hint="趣占的内容全部由当日干支与本命喜用推导，得先有一个人的生辰才能算。"
      action="添加人物"
      @action="store.editing = null; store.addDialogOpen = true"
    />

    <OracleLoading v-else-if="loading && !data" text="小团子正在翻今天的黄历…" />

    <template v-else-if="data">
      <section class="by-card trio">
        <div class="trio__cell">
          <div class="trio__k">今日人设</div>
          <div class="trio__v">{{ headline.persona?.value }}</div>
          <p class="trio__why">{{ headline.persona?.note }}</p>
        </div>
        <div class="trio__cell">
          <div class="trio__k">今日化身</div>
          <div class="trio__v">{{ headline.animal?.value }}</div>
          <p class="trio__why">{{ headline.animal?.note }}</p>
        </div>
        <div class="trio__cell trio__cell--time">
          <div class="trio__k"><IconTimer class="trio__ico" />吉时倒计时</div>
          <div class="trio__v trio__v--time">{{ countdownText }}</div>
          <p class="trio__why">{{ headline.countdown?.note }}</p>
        </div>
        <img class="trio__mascot" :src="mascot" alt="小团子" />
      </section>

      <p class="fun-badge">
        <i class="fun-badge__swatch" :style="{ background: data.colorHex }"></i>{{ badge }}
      </p>

      <div class="fun-grid">
        <section v-for="g in groups" :key="g.key" class="by-card fun-group">
          <div class="by-card-title">{{ g.label }}<em>{{ g.hint }}</em></div>
          <ul class="fun-list">
            <li v-for="it in g.items" :key="it.key" class="fun-item">
              <span class="fun-item__k">{{ it.label }}</span>
              <span class="fun-item__v">{{ it.value }}</span>
              <span class="fun-item__note">{{ it.note }}</span>
            </li>
          </ul>
        </section>
      </div>

      <p class="fun-disclaimer">{{ data.disclaimer }}</p>
    </template>
  </div>
</template>

<style scoped>
.fun-stamp {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px;
  background: color-mix(in srgb, var(--by-gold) 14%, transparent); color: var(--by-gold);
  font-size: 12px; letter-spacing: 0.1em; border: 1px solid color-mix(in srgb, var(--by-gold) 26%, transparent);
}
.fun-stamp__ico { font-size: 13px; }
.trio { position: relative; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--by-gap); padding-right: 118px; }
.trio__cell { background: var(--by-bg-2); border: 1px solid var(--by-line-soft); border-radius: 12px; padding: 14px 16px; min-width: 0; }
.trio__cell--time { display: flex; flex-direction: column; }
.trio__k { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--by-ink-3); letter-spacing: 0.14em; }
.trio__ico { font-size: 13px; color: var(--by-gold); }
.trio__v { margin-top: 8px; font-family: var(--font-serif); font-size: calc(17px * var(--fs)); line-height: 1.5; color: var(--by-ink); }
.trio__v--time { color: var(--by-accent); }
.trio__why { margin: 8px 0 0; font-size: 12px; line-height: 1.7; color: var(--by-ink-3); }
.trio__mascot {
  position: absolute; right: 8px; bottom: -14px; width: 104px; height: 104px; object-fit: contain;
  pointer-events: none; filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28));
}
.fun-badge {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  margin: calc(-1 * var(--by-gap)) 2px 0; font-size: 12px; color: var(--by-ink-3);
  letter-spacing: 0.08em; text-align: center;
}
.fun-badge__swatch { width: 12px; height: 12px; border-radius: 4px; border: 1px solid var(--by-line); flex: none; }
.fun-group { display: flex; flex-direction: column; }
/* 四组内容量差得多，auto-fit 会出现 3+1 的孤行，固定两列更好读 */
.fun-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--by-gap); }
.fun-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.fun-item {
  display: grid; grid-template-columns: 84px 1fr; gap: 2px 12px; align-items: baseline;
  padding: 9px 0; border-bottom: 1px dashed var(--by-line);
}
.fun-item:last-child { border-bottom: none; }
.fun-item__k { font-size: calc(13px * var(--fs)); color: var(--by-ink-3); }
.fun-item__v { font-size: calc(14px * var(--fs)); line-height: 1.75; color: var(--by-ink); }
.fun-item__note { grid-column: 2; font-size: 12px; line-height: 1.7; color: var(--by-ink-3); }
.fun-disclaimer { margin: 0 2px; font-size: 12px; line-height: 1.8; color: var(--by-ink-3); text-align: center; }
@media (max-width: 860px) {
  .trio { grid-template-columns: 1fr; padding-right: 16px; }
  .fun-grid { grid-template-columns: 1fr; }
  .trio__mascot { display: none; }
  .fun-badge { margin-top: 0; }
}
</style>
