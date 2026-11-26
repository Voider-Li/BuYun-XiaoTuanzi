<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { http, downloadBackup } from '../api/client'
import { useAppStore } from '../stores/app'
import PageHead from '../components/PageHead.vue'
import IconDownload from '~icons/lucide/download'
import IconUpload from '~icons/lucide/upload'
import IconFolderOpen from '~icons/lucide/folder-open'
import IconTrash2 from '~icons/lucide/trash-2'
import IconRotate from '~icons/lucide/rotate-ccw'
import IconPlug from '~icons/lucide/plug'
import IconHammer from '~icons/lucide/hammer'
import IconGithub from '~icons/simple-icons/github'
import IconQQ from '~icons/simple-icons/qq'

const IS_WEB = import.meta.env.VITE_ENGINE === 'local'

const store = useAppStore()
const s = computed(() => store.settings!)
const saving = ref(false)
const cacheCounts = ref<Record<string, number>>({})

async function save() {
  saving.value = true
  try {
    await store.persist()
    ElMessage.success('已保存到本机')
  } catch (e: any) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

/* ---------- AI 接口 ---------- */
const testing = ref(false)
const testResult = ref<any>(null)

const currentProvider = computed(() => store.providers.find((p) => p.id === s.value.ai.provider))
const modelOptions = computed(() => currentProvider.value?.models || (s.value.ai.model ? [s.value.ai.model] : []))
const proxied = computed(() => !!(IS_WEB && currentProvider.value?.web))

function pickProvider(id: string) {
  const p = store.providers.find((x) => x.id === id)
  if (!p) return
  s.value.ai.provider = id
  s.value.ai.baseURL = p.baseURL
  s.value.ai.model = p.recommend
}

async function testAi() {
  testing.value = true
  testResult.value = null
  try {
    testResult.value = await http.post('/ai/test', { settings: { ai: s.value.ai } })
    await store.persist()
  } catch (e: any) {
    testResult.value = { ok: false, error: e.message }
  } finally {
    testing.value = false
  }
}

/* ---------- 角色预设 ---------- */
async function restorePersona() {
  if (!store.personaDefaults) return
  s.value.persona = JSON.parse(JSON.stringify(store.personaDefaults))
  await save()
  ElMessage.success('已恢复默认角色预设')
}

/* ---------- 缓存 ---------- */
const CACHE_KINDS = [
  { key: 'daily', label: '每日运势' },
  { key: 'monthly', label: '月度走势' },
  { key: 'analysis', label: '命盘分析' },
  { key: 'synastry', label: '合盘结果' },
  { key: 'tarot', label: '塔罗牌局' }
]

async function loadCache() {
  try {
    const d: any = await http.get('/cache')
    const map: Record<string, number> = {}
    ;(d?.items || []).forEach((it: any) => { map[it.kind] = (map[it.kind] || 0) + 1 })
    cacheCounts.value = map
  } catch {
    cacheCounts.value = {}
  }
}

async function clearCache(kind: string) {
  const label = CACHE_KINDS.find((c) => c.key === kind)?.label || kind
  try {
    await ElMessageBox.confirm(`将删除全部「${label}」的本地结果，下次进入时重新生成。人物与设置不受影响。`, '清理缓存', { type: 'warning' })
  } catch { return }
  const r: any = await http.del(`/cache/${kind}`)
  ElMessage.success(`已清理 ${r.removed ?? 0} 项`)
  loadCache()
}

async function clearAllLocal() {
  try {
    await ElMessageBox.confirm(
      '将删除本浏览器里的全部卜云数据：人物、设置、缓存、塔罗牌局与聊天记录，重开后回到初始状态，且无法恢复。建议先「导出全部数据」备份。',
      '清空全部数据',
      { type: 'warning', confirmButtonText: '我已备份，全部删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith('buyun:')) keys.push(k)
  }
  keys.forEach((k) => localStorage.removeItem(k))
  location.reload()
}

/* ---------- 导入导出 ---------- */
const fileInput = ref<HTMLInputElement | null>(null)

async function onImportFile(ev: Event) {
  const file = (ev.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const bundle = JSON.parse(text)
    const r: any = await http.post('/import', bundle)
    await store.bootstrap()
    ElMessage.success(`导入完成：${r.people ?? 0} 个人物，设置已覆盖`)
  } catch (e: any) {
    ElMessage.error(e.message || '导入失败，请确认是本机导出的数据文件')
  } finally {
    if (fileInput.value) fileInput.value.value = ''
  }
}

/* ---------- 知识库 ---------- */
const kgStatus = ref<any>(null)
const kgTesting = ref(false)
const kgTestResult = ref<any>(null)
const job = ref<any>(null)
let poll: any = null

const STAGES = ['读取典籍', '切分段落', '建立关键词索引', '生成向量', '完成']
const stageIndex = computed(() => Math.max(0, STAGES.indexOf(job.value?.stage || '')))

async function loadKg() {
  try {
    kgStatus.value = await http.get('/knowledge/status')
  } catch {
    kgStatus.value = null
  }
}

async function kgTest() {
  kgTesting.value = true
  kgTestResult.value = null
  try {
    kgTestResult.value = await http.post('/knowledge/test', { embedding: s.value.knowledge.embedding })
    await store.persist()
    await loadKg()
  } catch (e: any) {
    kgTestResult.value = { mode: 'error', note: e.message }
  } finally {
    kgTesting.value = false
  }
}

function pickEmbed(id: string) {
  const p = store.embedProviders.find((x) => x.id === id)
  if (!p) return
  s.value.knowledge.embedding.provider = id
  s.value.knowledge.embedding.baseURL = p.baseURL
  s.value.knowledge.embedding.model = p.recommend
}

async function buildIndex(useEmbedding: boolean) {
  try {
    await store.persist()
    const r: any = await http.post('/knowledge/index', { useEmbedding })
    job.value = { id: r.jobId, stage: r.stage, percent: 0, status: 'running', logs: [] }
    poll = setInterval(async () => {
      try {
        const st: any = await http.get(`/knowledge/job/${r.jobId}`)
        job.value = st
        if (st.status === 'done' || st.status === 'error') {
          clearInterval(poll)
          poll = null
          await loadKg()
          if (st.status === 'done') ElMessage.success(st.message || '索引已建立')
          else ElMessage.error(st.error || '索引建立失败')
        }
      } catch {
        clearInterval(poll)
        poll = null
      }
    }, 900)
  } catch (e: any) {
    ElMessage.error(e.message || '无法启动索引任务')
  }
}

const docDialog = reactive({ open: false, title: '', text: '', source: '' })

async function addDoc() {
  if (docDialog.text.trim().length < 20) return ElMessage.warning('文本太短，至少 20 字')
  try {
    await http.post('/knowledge/docs', { title: docDialog.title, text: docDialog.text, source: docDialog.source })
    docDialog.open = false
    docDialog.title = ''
    docDialog.text = ''
    docDialog.source = ''
    await loadKg()
    ElMessage.success('已导入，重建索引后生效')
  } catch (e: any) {
    ElMessage.error(e.message || '导入失败')
  }
}

async function delDoc(id: string, title: string) {
  try {
    await ElMessageBox.confirm(`删除「${title}」后需重建索引。`, '删除典籍', { type: 'warning' })
  } catch { return }
  await http.del(`/knowledge/docs/${id}`)
  await loadKg()
}

async function openDir() {
  try {
    const r: any = await http.post('/knowledge/open-dir')
    ElMessage.info('目录已在系统文件管理器中打开：' + r.dir)
  } catch (e: any) {
    ElMessage.warning('无法自动打开，请手动前往 ' + (kgStatus.value?.dir || store.dataDir))
  }
}

const seedDocs = computed(() => (kgStatus.value?.docs || []).filter((d: any) => d.builtin))
const ownDocs = computed(() => (kgStatus.value?.docs || []).filter((d: any) => !d.builtin))

onMounted(async () => { await Promise.all([loadCache(), loadKg()]) })
onUnmounted(() => { if (poll) clearInterval(poll) })
</script>

<template>
  <div class="by-page" v-if="s">
    <PageHead title="设置" subtitle="所有配置与结果都只写在本机用户目录，不上传、不同步、不收集" :person="false" :add="false" />

    <section class="by-card zone">
      <div class="by-card-title">常规</div>
      <div class="rows">
        <div class="row"><span class="row__k">主题</span>
          <el-radio-group v-model="s.ui.theme" @change="save">
            <el-radio-button value="light">亮色</el-radio-button>
            <el-radio-button value="dark">暗色</el-radio-button>
            <el-radio-button value="auto">跟随系统</el-radio-button>
          </el-radio-group>
        </div>
        <div class="row"><span class="row__k">星空浓度</span>
          <div class="row__slider">
            <el-slider v-model="s.ui.star" :min="0" :max="100" :step="5" :format-tooltip="(v: number) => v + '%'" @change="save" />
          </div>
          <span class="row__hint">只在暗色模式下可见，0 为纯墨蓝底</span>
        </div>
        <div class="row"><span class="row__k">星野动效</span>
          <el-switch v-model="s.ui.motion" :active-value="1" :inactive-value="0" @change="save" />
          <span class="row__hint">关闭后星点静止、换主题不再走圆圈展开</span>
        </div>
        <div class="row"><span class="row__k">全局正文字号</span>
          <div class="row__slider">
            <el-slider v-model="s.ui.fontScale" :min="0.85" :max="1.35" :step="0.05" :format-tooltip="(v: number) => v.toFixed(2) + ' 倍'" @change="save" />
            <el-button text @click="s.ui.fontScale = 1; save()">标准</el-button>
          </div>
        </div>
        <div class="row"><span class="row__k">子时流派</span>
          <el-radio-group v-model="s.ui.ziShiSect" @change="save">
            <el-radio-button :value="2">夜子时不换日柱</el-radio-button>
            <el-radio-button :value="1">23:00 即换日柱</el-radio-button>
          </el-radio-group>
        </div>
        <div class="row"><span class="row__k">时区中央经线</span>
          <el-input-number v-model="s.ui.centralMeridian" :min="60" :max="150" :step="0.5" :precision="2" :controls="false" @change="save" />
          <span class="row__hint">默认 120°（东八区标准经线），影响真太阳时校正量</span>
        </div>
        <div class="row"><span class="row__k">清理缓存</span>
          <div class="row__btns">
            <el-button v-for="c in CACHE_KINDS" :key="c.key" plain size="small" @click="clearCache(c.key)">
              {{ c.label }}<em v-if="cacheCounts[c.key]"> {{ cacheCounts[c.key] }}</em>
            </el-button>
          </div>
        </div>
        <div class="row"><span class="row__k">数据迁移</span>
          <div class="row__btns">
            <el-button plain :icon="IconDownload" @click="downloadBackup">导出全部数据</el-button>
            <el-button plain :icon="IconUpload" @click="fileInput?.click()">导入数据文件</el-button>
            <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" @change="onImportFile" />
          </div>
        </div>
        <div class="row"><span class="row__k">数据目录</span><code class="row__path">{{ store.dataDir }}</code></div>
        <div v-if="IS_WEB" class="row"><span class="row__k">清除全部数据</span>
          <div class="row__btns">
            <el-button plain type="danger" :icon="IconTrash2" @click="clearAllLocal">清除本浏览器的全部数据</el-button>
          </div>
          <span class="row__hint">人物、设置、缓存、塔罗与聊天记录一起删除，无法恢复</span>
        </div>
      </div>
      <p class="notice data-note">
        导出：生成一份完整 JSON，包含人物、设置、缓存与塔罗牌局；设置里填过密钥也会一并导出，对外分享前先在设置里清空密钥。
        导入：覆盖同名的设置与人物，完成即刷新页面。
        清理缓存：只删除计算结果，不动人物和设置，下次进入会自动重算。
      </p>
    </section>

    <section class="by-card zone">
      <div class="by-card-title">AI 接口</div>
      <div class="rows">
        <div class="row"><span class="row__k">服务商</span>
          <el-select :model-value="s.ai.provider" @change="pickProvider" class="w220">
            <el-option v-for="p in store.providers" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
          <span v-if="currentProvider?.note" class="row__hint">{{ currentProvider.note }}</span>
        </div>
        <div class="row"><span class="row__k">接口地址</span>
          <el-input v-model="s.ai.baseURL" placeholder="https://…/v1" class="w360" @change="save" />
          <span v-if="proxied" class="row__hint">网页版固定走本站代理，此处无需改动</span>
        </div>
        <div class="row"><span class="row__k">模型</span>
          <el-select v-model="s.ai.model" filterable allow-create default-first-option class="w280" @change="save">
            <el-option v-for="m in modelOptions" :key="m" :label="m" :value="m" />
          </el-select>
        </div>
        <div class="row"><span class="row__k">API 密钥</span>
          <el-input v-model="s.ai.apiKey" type="password" show-password :placeholder="proxied ? '网页版经本站代理读取服务端密钥，无需填写' : currentProvider?.id === 'deepseek' ? '留空时读取 DEEPSEEK_API_KEY' : currentProvider?.keyOptional ? '本地模型可留空' : '填入后仅保存在本机'" class="w360" @change="save" />
          <el-link v-if="currentProvider?.keyUrl" :href="currentProvider.keyUrl" target="_blank" rel="noreferrer" type="primary">申请密钥</el-link>
        </div>
        <div class="row"><span class="row__k">采样温度</span>
          <el-slider v-model="s.ai.temperature" :min="0" :max="1.5" :step="0.05" class="w220" @change="save" />
        </div>
        <div class="row"><span class="row__k">连通性</span>
          <el-button plain :loading="testing" :icon="IconPlug" @click="testAi">测试连接</el-button>
        </div>
      </div>
      <div v-if="testResult" class="test" :class="testResult.ok ? 'ok' : 'bad'">
        <p v-if="testResult.ok">
          连通正常（{{ testResult.latency }} ms，{{ testResult.model }}）：{{ testResult.reply }}
        </p>
        <p v-else>{{ testResult.error || '连接失败，请检查接口地址、密钥与模型名' }}</p>
      </div>
      <p class="notice">使用须知：DeepSeek 密钥可由网页版服务端环境变量 DEEPSEEK_API_KEY 提供，不会下发到浏览器；桌面版也可在下方填写，但仍以明文保存在本机配置文件。本站不注册、不登录、不上传你的排盘与占卜数据；调用 AI 时，提示词会发送给所选服务商。网页版默认走本站代理，若改用其他服务商，请求由你的浏览器直接发给该服务商。</p>
    </section>

    <section class="by-card zone">
      <div class="by-card-title">角色预设<el-button class="fr" text :icon="IconRotate" @click="restorePersona">恢复默认</el-button></div>
      <div class="rows">
        <div class="row"><span class="row__k">称谓</span><el-input v-model="s.persona.name" class="w220" @change="save" /></div>
        <div class="col">
          <span class="row__k">说话风格</span>
          <el-input v-model="s.persona.style" type="textarea" :autosize="{ minRows: 3, maxRows: 8 }" @change="save" />
        </div>
        <div class="col">
          <span class="row__k">分析框架</span>
          <el-input v-model="s.persona.framework" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" @change="save" />
        </div>
        <div class="col">
          <span class="row__k">评分口径</span>
          <el-input v-model="s.persona.rubric" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" @change="save" />
        </div>
        <div class="col">
          <span class="row__k">落款</span>
          <el-input v-model="s.persona.signature" @change="save" />
        </div>
      </div>
      <p class="notice">今日综合分与四个分项由 AI 结合命盘生成，星级和等级由程序统一换算；宜忌、幸运项、月运与合盘评分仍由本地规则引擎计算，AI 不可用时自动回落本地结果。</p>
    </section>

    <section class="by-card zone">
      <div class="by-card-title">知识库</div>
      <div class="rows">
        <div class="row"><span class="row__k">启用本地典籍增强</span>
          <el-switch v-model="s.knowledge.enabled" @change="save" />
          <span class="row__hint">关闭后所有功能照常，只是不再引用典籍原文</span>
        </div>
        <div class="row"><span class="row__k">引用条数</span>
          <el-input-number v-model="s.knowledge.topK" :min="1" :max="8" :controls="false" @change="save" />
        </div>
        <div class="row"><span class="row__k">索引状态</span>
          <template v-if="kgStatus">
            <span class="stat">
              {{ kgStatus.built ? `已建索引 · ${kgStatus.chunkCount} 段 / ${kgStatus.docCount} 篇 · ${kgStatus.mode === 'hybrid' ? '向量+关键词' : '关键词'} · ${(kgStatus.totalChars / 10000).toFixed(1)} 万字` : '尚未建立索引' }}
            </span>
            <span v-if="kgStatus.builtAt" class="row__hint">{{ kgStatus.builtAt.slice(0, 16).replace('T', ' ') }}</span>
          </template>
        </div>

        <div class="row"><span class="row__k">嵌入服务</span>
          <el-select :model-value="s.knowledge.embedding.provider" @change="pickEmbed" class="w220">
            <el-option label="不使用向量嵌入" value="none" />
            <el-option v-for="p in store.embedProviders" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
          <el-input v-model="s.knowledge.embedding.baseURL" placeholder="接口地址" class="w280" @change="save" />
          <el-input v-model="s.knowledge.embedding.model" placeholder="嵌入模型名" class="w220" @change="save" />
          <el-input v-model="s.knowledge.embedding.apiKey" type="password" show-password placeholder="密钥" class="w220" @change="save" />
        </div>

        <div class="row"><span class="row__k">操作</span>
          <div class="row__btns">
            <el-button plain :loading="kgTesting" @click="kgTest">测试检索</el-button>
            <el-button type="primary" :icon="IconHammer" :disabled="!!job && job.status === 'running'" @click="buildIndex(true)">建立索引（含向量）</el-button>
            <el-button plain @click="buildIndex(false)">仅关键词索引</el-button>
            <el-button plain @click="docDialog.open = true">导入典籍文本</el-button>
            <el-button plain :icon="IconFolderOpen" @click="openDir">打开文档目录</el-button>
          </div>
        </div>

        <el-progress
          v-if="job"
          :percentage="Math.round(job.percent || 0)"
          :status="job.status === 'error' ? 'exception' : job.status === 'done' ? 'success' : ''"
          :stroke-width="14"
          striped
          striped-flow
        />
        <div v-if="job" class="stages">
          <span v-for="(st, i) in STAGES" :key="st" :class="{ on: i <= stageIndex, cur: i === stageIndex && job.status === 'running' }">{{ st }}</span>
          <em>{{ job.message || job.error || '' }}</em>
        </div>
      </div>

      <div v-if="kgTestResult" class="test" :class="kgTestResult.mode === 'error' ? 'bad' : 'ok'">
        <p>{{ kgTestResult.mode === 'error' ? kgTestResult.note : `检索可用（${kgTestResult.mode}，${kgTestResult.latency} ms）` }}</p>
        <p v-if="kgTestResult.sample" class="test__sample">{{ kgTestResult.sample.title }}：{{ String(kgTestResult.sample.text || '').slice(0, 60) }}…</p>
      </div>

      <div class="docs">
        <div class="docs__head">内置公共领域古籍 <em>{{ seedDocs.length }} 篇</em></div>
        <div class="docs__list">
          <span v-for="d in seedDocs.slice(0, 12)" :key="d.id" class="doc">{{ d.title }}</span>
          <span v-if="seedDocs.length > 12" class="doc more">…共 {{ seedDocs.length }} 篇，可在文档目录查看</span>
        </div>
        <template v-if="ownDocs.length">
          <div class="docs__head">我导入的 <em>{{ ownDocs.length }} 篇</em></div>
          <div v-for="d in ownDocs" :key="d.id" class="doc row2">
            <b>{{ d.title }}</b>
            <span>{{ (d.chars / 1000).toFixed(1) }}k 字</span>
            <span v-if="d.source" class="doc__src">{{ d.source }}</span>
            <button class="op danger" @click="delDoc(d.id, d.title)"><IconTrash2 />删除</button>
          </div>
        </template>
      </div>
    </section>

    <section class="by-card zone about">
      <div class="by-card-title">关于</div>
      <div class="rows">
        <div class="row"><span class="row__k">作者</span><span class="about__name">清辉 Voider-LYH</span></div>
        <div class="row"><span class="row__k">GitHub</span>
          <a class="about__link" href="https://github.com/Voider-Li" target="_blank" rel="noreferrer">
            <IconGithub class="about__ico" />github.com/Voider-Li
          </a>
        </div>
        <div class="row"><span class="row__k">QQ 邮箱</span>
          <a class="about__link" href="mailto:2054652403@qq.com">
            <IconQQ class="about__ico" />2054652403@qq.com
          </a>
        </div>
      </div>
      <p class="notice">卜云 · 本地优先的八字命理与塔罗工具。排盘、运势与占卜都在你自己的浏览器里完成；题图与牌面均为自绘，不使用外部图库。</p>
    </section>

    <div class="savebar">
      <el-button type="primary" :loading="saving" @click="save">保存设置</el-button>
      <span class="savebar__hint">多数修改已即时写入本机；此处按钮用于批量保存。</span>
    </div>

    <el-dialog v-model="docDialog.open" title="导入典籍文本" width="620px">
      <el-form label-position="top">
        <el-form-item label="标题">
          <el-input v-model="docDialog.title" placeholder="如：某赋 · 自编注本" />
        </el-form-item>
        <el-form-item label="出处（选填）">
          <el-input v-model="docDialog.source" placeholder="版本 / 来源说明" />
        </el-form-item>
        <el-form-item label="正文">
          <el-input v-model="docDialog.text" type="textarea" :rows="10" placeholder="粘贴公有领域古籍原文或自己的笔记，至少 20 字" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="docDialog.open = false">取消</el-button>
        <el-button type="primary" @click="addDoc">保存并待索引</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.rows { display: flex; flex-direction: column; gap: 12px; }
.row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.row__k { width: 132px; flex: none; color: var(--by-ink-3); font-size: 13px; }
.row__hint { font-size: 12px; color: var(--by-ink-3); }
.row__btns { display: flex; gap: 8px; flex-wrap: wrap; }
.row__slider { display: flex; align-items: center; gap: 10px; width: 320px; }
.row__path { font-size: 12px; color: var(--by-ink-2); background: var(--by-bg-2); padding: 3px 8px; border-radius: 6px; word-break: break-all; }
.col { display: flex; flex-direction: column; gap: 6px; }
.col .row__k { width: auto; }
.w220 { width: 220px; }
.w280 { width: 280px; }
.w360 { width: 360px; max-width: 100%; }
.hidden { display: none; }
.fr { float: right; }
.test { margin-top: 12px; padding: 10px 12px; border-radius: 10px; font-size: 13px; line-height: 1.8; }
.test p { margin: 0; }
.test.ok { background: rgba(93, 156, 124, 0.12); color: var(--by-jade); }
.test.bad { background: rgba(207, 75, 64, 0.12); color: #cf4b40; }
.test__sample { font-size: 12px; opacity: 0.9; }
.notice { margin: 14px 0 0; font-size: 12px; color: var(--by-ink-3); line-height: 1.8; }
.stat { font-size: 13px; color: var(--by-ink); }
.stages { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 8px; font-size: 12px; color: var(--by-ink-3); }
.stages span { padding: 2px 8px; border: 1px solid var(--by-line); border-radius: 999px; }
.stages span.on { color: var(--by-jade); border-color: var(--by-jade); }
.stages span.cur { color: var(--by-accent); border-color: var(--by-accent); }
.stages em { font-style: normal; margin-left: auto; }
.docs { margin-top: 16px; border-top: 1px dashed var(--by-line); padding-top: 12px; }
.docs__head { font-size: 12px; color: var(--by-ink-3); margin-bottom: 6px; }
.docs__head em { font-style: normal; }
.docs__list { display: flex; flex-wrap: wrap; gap: 6px; }
.doc { font-size: 12px; background: var(--by-bg-2); border-radius: 6px; padding: 3px 8px; color: var(--by-ink-2); }
.doc.more { background: none; }
.row2 { display: flex; align-items: center; gap: 10px; margin: 4px 0; }
.row2 b { font-weight: 600; color: var(--by-ink); }
.doc__src { font-size: 11px; color: var(--by-ink-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 240px; }
.op { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; background: none; border: none; cursor: pointer; font-size: 12px; color: var(--by-ink-2); font-family: inherit; }
.op.danger:hover { color: var(--by-danger); }
.savebar { display: flex; align-items: center; gap: 12px; }
.savebar__hint { font-size: 12px; color: var(--by-ink-3); }
.data-note { max-width: 78ch; }
.about__name { font-family: var(--font-serif); color: var(--by-ink); letter-spacing: 0.06em; }
.about__link { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--by-ink-2); text-decoration: none; padding: 3px 8px; border: 1px solid var(--by-line); border-radius: 8px; transition: 0.16s; }
.about__link:hover { color: var(--by-accent); border-color: color-mix(in srgb, var(--by-accent) 40%, var(--by-line)); background: var(--by-bg-2); }
.about__ico { width: 15px; height: 15px; }
.about .notice { margin-top: 4px; }
</style>
