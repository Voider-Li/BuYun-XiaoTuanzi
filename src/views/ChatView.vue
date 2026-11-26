<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { sse, http } from '../api/client'
import { useAppStore } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import MarkdownView from '../components/MarkdownView.vue'
import IconSend from '~icons/lucide/send'
import IconEraser from '~icons/lucide/eraser'
import IconBookOpen from '~icons/lucide/book-open'
import mascot from '../assets/xiaotuanzi.png'

interface Msg { role: 'user' | 'assistant'; content: string; hits?: any[]; mode?: string }

const store = useAppStore()
const messages = ref<Msg[]>([])
const input = ref('')
const running = ref(false)
const meta = ref<any>(null)
const scrollEl = ref<HTMLElement | null>(null)
const ctrl = ref<AbortController | null>(null)

const kgOn = computed(() => !!store.settings?.knowledge?.enabled)
const target = computed(() => meta.value?.target?.name || store.activePerson?.name || '')

async function scrollDown() {
  await nextTick()
  if (scrollEl.value) scrollEl.value.scrollTop = scrollEl.value.scrollHeight
}

function persist() {
  const id = store.activePersonId || 'anon'
  http.put('/chat/history', { personId: id, messages: messages.value }).catch(() => {})
}

async function ask(text?: string) {
  const q = String(text ?? input.value).trim()
  if (!q || running.value) return
  if (!store.aiReady) return ElMessage.warning('AI 聊天需要先在设置里配置接口')
  input.value = ''
  messages.value.push({ role: 'user', content: q })
  const reply: Msg = { role: 'assistant', content: '', hits: [], mode: '' }
  messages.value.push(reply)
  running.value = true
  ctrl.value = new AbortController()
  await scrollDown()
  try {
    await sse(
      '/chat/stream',
      { personId: store.activePersonId, question: q, history: messages.value.slice(0, -2).map((m) => ({ role: m.role, content: m.content })) },
      {
        onStart: () => {},
        onMeta: (m) => { meta.value = m; reply.mode = m?.knowledge?.mode; reply.hits = m?.knowledge?.hits || [] },
        onDelta: (t) => { reply.content += t; scrollDown() },
        onDone: () => {},
        onError: (e) => { reply.content = reply.content || `（生成失败：${e.message}）`; ElMessage.error(e.message || '生成失败') }
      },
      ctrl.value.signal
    )
  } catch (e: any) {
    if (e.name !== 'AbortError') reply.content = reply.content || `（连接中断：${e.message}）`
  } finally {
    running.value = false
    ctrl.value = null
    persist()
    scrollDown()
  }
}

async function clearAll() {
  try {
    await ElMessageBox.confirm('清空后本地对话记录不再保留（命盘信息不受影响）。', '清空对话', { type: 'warning' })
  } catch { return }
  messages.value = []
  meta.value = null
  persist()
}

watch(() => store.activePersonId, async () => { await loadHistory() })

async function loadHistory() {
  const id = store.activePersonId || 'anon'
  try {
    const d: any = await http.get(`/chat/history?personId=${id}`)
    messages.value = Array.isArray(d?.messages) ? d.messages : []
  } catch {
    messages.value = []
  }
  if (store.activePerson?.id) {
    try {
      meta.value = { target: { name: store.activePerson.name, pillars: '', dayMaster: '', yongShen: [] } }
    } catch { /* ignore */ }
  }
  scrollDown()
}

onMounted(loadHistory)
</script>

<template>
  <div class="by-page by-solid chat">
    <PageHead title="AI 聊天" :subtitle="`测算对象：${target || '未选择人物'} · 本地典籍库${kgOn ? '已启用' : '未启用'}`" @change="loadHistory">
      <template #extra>
        <el-button v-if="messages.length" plain @click="clearAll"><IconEraser class="ico" />清空对话</el-button>
      </template>
    </PageHead>

    <div ref="scrollEl" class="chat__body by-card">
      <div v-if="!messages.length" class="chat__intro">
        <p class="chat__hi">命理师{{ store.settings?.persona?.name ? '·' + store.settings.persona.name : '' }}在此。下面几句可以先问。</p>
        <div class="chat__preset">
          <button v-for="q in store.suggestedQuestions" :key="q" class="chip" @click="ask(q)">{{ q }}</button>
        </div>
      </div>

      <div v-for="(m, i) in messages" :key="i" class="msg" :class="m.role">
        <div class="msg__avatar">
          <img v-if="m.role !== 'user'" :src="mascot" alt="小团子" />
          <template v-else>{{ (store.activePerson?.name || '我').slice(0, 1) }}</template>
        </div>
        <div class="msg__col">
          <div class="msg__bubble">
            <MarkdownView v-if="m.role === 'assistant' && m.content" :source="m.content" />
            <template v-else>{{ m.content }}</template>
            <i v-if="m.role === 'assistant' && running && i === messages.length - 1" class="caret"></i>
          </div>
          <div v-if="m.role === 'assistant' && m.hits?.length" class="msg__src">
            <IconBookOpen class="ico" />
            <span v-for="h in m.hits" :key="h.id || h.title">{{ h.title }}</span>
            <em>{{ m.mode === 'hybrid' ? '向量+关键词' : m.mode === 'keyword' ? '关键词检索' : '' }}</em>
          </div>
        </div>
      </div>
    </div>

    <div class="chat__input">
      <el-input
        v-model="input"
        type="textarea"
        :rows="2"
        resize="none"
        :placeholder="store.aiReady ? '接着问，Enter 发送，Shift+Enter 换行' : '先到设置里配置 AI 接口，才能开始对话'"
        @keydown.enter.exact.prevent="ask()"
      />
      <div class="chat__btns">
        <el-button v-if="running" @click="ctrl?.abort()">停止</el-button>
        <el-button type="primary" :loading="running" :disabled="!input.trim()" @click="ask()">
          <IconSend class="ico" />发送
        </el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat { display: flex; flex-direction: column; height: var(--by-chat-h); padding-bottom: calc(12px * var(--fs)); }
.chat__body { flex: 1; overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 16px; }
.chat__intro { margin: auto; text-align: center; max-width: 640px; }
.chat__hi { font-family: var(--font-serif); font-size: calc(17px * var(--fs)); margin: 0 0 14px; }
.chat__preset { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.chip { background: var(--by-bg-2); border: 1px solid var(--by-line); color: var(--by-ink-2); border-radius: 999px; padding: 6px 13px; font-size: 13px; cursor: pointer; font-family: inherit; transition: 0.15s; }
.chip:hover { border-color: var(--by-accent); color: var(--by-accent); }
.msg { display: flex; gap: 10px; max-width: 900px; }
.msg.user { flex-direction: row-reverse; align-self: flex-end; }
.msg__avatar { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-family: var(--font-serif); background: var(--by-bg-2); border: 1px solid var(--by-line); }
.msg.user .msg__avatar { background: var(--by-accent-soft); color: var(--by-accent); border-color: transparent; }
.msg__avatar img { width: 100%; height: 100%; object-fit: contain; }
.msg__col { min-width: 0; }
.msg__bubble { background: var(--by-bg-2); border-radius: 12px; padding: 10px 14px; line-height: 1.85; font-size: calc(14px * var(--fs)); white-space: pre-wrap; word-break: break-word; }
.msg.user .msg__bubble { background: var(--by-accent-soft); }
.msg__bubble :deep(p) { margin: 0 0 8px; white-space: normal; }
.msg__bubble :deep(p:last-child) { margin-bottom: 0; }
.msg__src { margin-top: 6px; font-size: 11px; color: var(--by-ink-3); display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: center; }
.msg__src em { font-style: normal; padding: 0 6px; border: 1px solid var(--by-line); border-radius: 4px; }
.caret { display: inline-block; width: 2px; height: 1em; background: var(--by-accent); vertical-align: -2px; animation: blink 1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
.chat__input { display: flex; gap: 10px; align-items: flex-end; }
.chat__btns { display: flex; flex-direction: column; gap: 6px; }
.ico { margin-right: 6px; vertical-align: -2px; }
</style>
