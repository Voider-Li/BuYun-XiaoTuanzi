<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { http, sse } from '../api/client'
import { useAppStore } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import PillarBoard from '../components/PillarBoard.vue'
import EmptyState from '../components/EmptyState.vue'
import IconTrash2 from '~icons/lucide/trash-2'
import IconType from '~icons/lucide/type'
import IconAlert from '~icons/lucide/triangle-alert'

const store = useAppStore()
const chart = ref<any>(null)
const record = ref<any>(null)
const streamText = ref('')
const running = ref(false)
const stale = ref(false)
const staleReason = ref('')
const ctrl = ref<AbortController | null>(null)

const fontScale = computed(() => store.settings?.ui?.analysisFontScale ?? 1)
const fontStyle = computed(() => ({ '--fs': String(fontScale.value) }))

async function loadChart() {
  const p = store.activePerson
  if (!p?.id) return
  chart.value = await http.get(`/chart?personId=${p.id}`)
}

async function loadCache() {
  const p = store.activePerson
  record.value = null
  stale.value = false
  if (!p?.id) return
  const hit = await http.get(`/analysis?personId=${p.id}`)
  if (!hit) return
  if (hit.stale) {
    stale.value = true
    staleReason.value = hit.reason || '出生信息已修改'
    record.value = hit
  } else {
    record.value = hit
  }
}

async function refreshAll() {
  await Promise.all([loadChart(), loadCache()])
}

async function start() {
  if (!store.aiReady) {
    ElMessage.warning('命盘分析需要 AI 接口，请先到设置里配置')
    return
  }
  const p = store.activePerson
  if (!p?.id) return
  running.value = true
  streamText.value = ''
  record.value = null
  stale.value = false
  ctrl.value = new AbortController()
  try {
    await sse(
      '/analysis/stream',
      { personId: p.id },
      {
        onDelta: (t) => { streamText.value += t },
        onDone: (rec) => { record.value = rec; streamText.value = '' },
        onError: (e) => { ElMessage.error(e.message || '生成失败') }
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

function stop() {
  ctrl.value?.abort()
  running.value = false
}

async function clearCache() {
  const p = store.activePerson
  if (!p?.id) return
  try {
    await ElMessageBox.confirm('将删除此人本地的命盘分析结果，之后需重新生成。', '清除缓存', { type: 'warning' })
  } catch { return }
  await http.del(`/analysis/${p.id}`)
  record.value = null
  stale.value = false
  ElMessage.success('已清除')
}

async function setFont(v: number) {
  if (!store.settings) return
  store.settings.ui.analysisFontScale = v
  await store.persist()
}

watch(() => store.activePersonId, refreshAll)
onMounted(async () => { await loadChart(); await loadCache() })

const steps = computed(() => record.value?.steps || [])
const showStream = computed(() => running.value && streamText.value.length > 0)
</script>

<template>
  <div class="by-page by-solid" :style="fontStyle">
    <PageHead title="命盘分析" subtitle="六步拆解：日主旺衰 · 格局 · 用神 · 大运 · 综合断语 · 综合建议" @change="refreshAll">
      <template #extra>
        <el-dropdown trigger="click" @command="setFont">
          <el-button plain><IconType class="ico" />字号</el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-for="v in [0.85, 1, 1.15, 1.3]" :key="v" :command="v" :class="{ on: v === fontScale }">{{ v === 1 ? '标准' : v < 1 ? '小' : '大 ' + v }}</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button v-if="record && !running" plain @click="clearCache"><IconTrash2 class="ico" />清除缓存</el-button>
      </template>
    </PageHead>

    <EmptyState
      v-if="!store.activePerson"
      text="还没有人物档案"
      hint="命盘分析需要一个人的完整出生信息。"
      action="添加人物"
      @action="store.editing = null; store.addDialogOpen = true"
    />

    <template v-else>
      <section class="by-card">
        <div class="by-card-title">四柱速览<em v-if="chart">{{ chart.dayMaster.name }} · {{ chart.geJu.name }}</em></div>
        <PillarBoard v-if="chart" :pillars="chart.pillars" />
      </section>

      <div class="actions">
        <el-button v-if="!running" type="primary" size="large" @click="start">{{ record ? '重新生成' : '开始分析' }}</el-button>
        <el-button v-else size="large" @click="stop">停止</el-button>
        <span v-if="!store.aiReady" class="actions__hint">未配置 AI 接口，分析功能暂不可用。</span>
        <span v-else-if="record && !running" class="actions__hint">生成于 {{ (record.createdAt || '').replace('T', ' ').slice(0, 16) }}</span>
      </div>

      <el-alert v-if="stale && record" type="warning" :closable="false" class="stale">
        <template #title><IconAlert class="ico" /> {{ staleReason }}</template>
      </el-alert>

      <section v-if="running && !showStream" class="by-card wait">
        <div class="wait__dot"></div>
        <p>小团子正在展卷…首个字出现在这里后即可边读边生成</p>
      </section>

      <section v-if="showStream" class="by-card stream">
        <div class="by-card-title">正在生成</div>
        <pre class="stream__text">{{ streamText }}<i class="caret"></i></pre>
      </section>

      <template v-if="record && !running">
        <section v-for="(s, i) in steps" :key="s.title" class="by-card step">
          <div class="by-card-title"><span class="step__no">{{ ['一', '二', '三', '四', '五', '六'][i] }}</span>{{ s.title }}</div>

          <template v-if="s.kind === 'layer'">
            <blockquote v-if="s.wenyan" class="by-wenyan">{{ s.wenyan }}</blockquote>
            <p v-if="s.baihua" class="by-baihua">{{ s.baihua }}</p>
          </template>

          <template v-else-if="s.kind === 'table'">
            <table class="by-md dimtable">
              <thead><tr><th>维度</th><th>文言断语</th><th>白话详解</th></tr></thead>
              <tbody>
                <tr v-for="r in s.rows" :key="r.dim">
                  <td class="dimtable__k">{{ r.dim }}</td>
                  <td class="dimtable__w">{{ r.wenyan || '—' }}</td>
                  <td>{{ r.baihua }}</td>
                </tr>
              </tbody>
            </table>
          </template>

          <ul v-else-if="s.kind === 'list'" class="step__list">
            <li v-for="(t, j) in s.items" :key="j">{{ t }}</li>
          </ul>
        </section>

        <p v-if="record.missing?.length" class="miss">本次生成缺少：{{ record.missing.join('、') }}，可重新生成补全。</p>

        <section v-if="record.knowledge" class="by-card kg">
          <div class="by-card-title">典籍引用</div>
          <ul>
            <li v-for="(h, i) in record.knowledge.hits" :key="i">
              <a v-if="h.url" :href="h.url" target="_blank" rel="noreferrer">{{ h.title }}</a>
              <span v-else>{{ h.title }}</span>
              <em>{{ h.mode || record.knowledge.mode }}</em>
            </li>
            <li v-if="!record.knowledge.hits?.length">{{ record.knowledge.note || '本次未引用本地典籍。' }}</li>
          </ul>
        </section>

        <p class="disc">{{ record.disclaimer || store.disclaimer }}</p>
      </template>
    </template>
  </div>
</template>

<style scoped>
.actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.actions__hint { font-size: 12px; color: var(--by-ink-3); }
.ico { margin-right: 6px; vertical-align: -2px; }
.stale { margin-bottom: 14px; }
.wait { text-align: center; padding: 40px; }
.wait__dot { width: 34px; height: 34px; margin: 0 auto 12px; border-radius: 50%; border: 2px solid var(--by-line); border-top-color: var(--by-accent); animation: spin 1.2s linear infinite; }
.wait p { color: var(--by-ink-3); font-size: 13px; margin: 0; }
@keyframes spin { to { transform: rotate(360deg); } }
.stream__text { white-space: pre-wrap; word-break: break-word; font-family: inherit; font-size: calc(14px * var(--fs)); line-height: 1.9; margin: 0; color: var(--by-ink-2); max-height: 60vh; overflow: auto; }
.caret { display: inline-block; width: 2px; height: 1em; background: var(--by-accent); vertical-align: -2px; animation: blink 1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
.step__no { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--by-accent-soft); color: var(--by-accent); font-size: 12px; margin-right: 8px; }
.by-wenyan { margin: 0 0 10px; padding: 10px 14px; border-left: 3px solid var(--by-gold); background: var(--by-bg-2); font-family: var(--font-serif); line-height: 1.9; }
.by-baihua { margin: 0; line-height: 1.95; color: var(--by-ink); }
.dimtable { width: 100%; }
.dimtable__k { font-family: var(--font-serif); white-space: nowrap; }
.dimtable__w { font-family: var(--font-serif); color: var(--by-gold); }
.step__list { margin: 0; padding-left: 20px; line-height: 1.95; }
.miss { font-size: 12px; color: #c08a3e; margin: 6px 2px; }
.kg ul { margin: 0; padding-left: 18px; font-size: 13px; color: var(--by-ink-2); line-height: 1.8; }
.kg li em { font-style: normal; color: var(--by-ink-3); margin-left: 8px; font-size: 11px; }
.disc { margin: 0 2px; font-size: 12px; color: var(--by-ink-3); line-height: 1.8; }
:deep(.el-dropdown-menu__item.on) { color: var(--by-accent); font-weight: 600; }
</style>
