/**
 * 典籍库与检索（Node 版）：典籍文件读写、索引构建、混合检索。
 * 分词/切块/BM25 打分在 rag-core.js，站点版 web/rag.ts 共用同一套算法。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as store from './store.js'
import { embed, embedConfig, AiError } from './ai.js'
import { tokenize, chunkText, bm25Rank, formatHits, parseSeedDoc } from './rag-core.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SEED_DIR = path.join(__dirname, '..', 'knowledge', 'seed')

export { tokenize, chunkText, formatHits }

const jobs = new Map()

export function jobState(id) {
  return jobs.get(id) || null
}

function newJob(type) {
  const id = crypto.randomUUID().slice(0, 8)
  const job = { id, type, status: 'running', stage: '准备', percent: 0, message: '', error: null, startedAt: Date.now(), finishedAt: null, logs: [] }
  jobs.set(id, job)
  for (const [k, v] of jobs) {
    if (v.status !== 'running' && jobs.size > 12) jobs.delete(k)
  }
  return job
}

function tick(job, stage, percent, message) {
  job.stage = stage
  job.percent = percent
  if (message) job.message = message
  job.logs.push({ at: Date.now(), stage, percent, message: message || '' })
}

export function ensureSeedDocs() {
  const existing = store.listKnowledgeDocs()
  if (existing.length) return 0
  let files = []
  try {
    files = fs.readdirSync(SEED_DIR).filter((f) => f.endsWith('.txt'))
  } catch {
    return 0
  }
  let n = 0
  for (const f of files) {
    try {
      const { title, source, text } = parseSeedDoc(f, fs.readFileSync(path.join(SEED_DIR, f), 'utf8'))
      if (text.length < 40) continue
      const id = 'builtin-' + crypto.createHash('md5').update(f).digest('hex').slice(0, 10)
      store.writeKnowledgeDoc({ id, title, source, builtin: true, text, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
      n++
    } catch {
      /* 跳过坏文件 */
    }
  }
  return n
}

export function readIndex() {
  return store.readJSON('knowledge/index.json', { version: 1, builtAt: null, mode: 'none', chunks: [], stats: {} })
}

function writeIndex(idx) {
  store.writeJSON('knowledge/index.json', idx)
}

export function indexStatus() {
  const idx = readIndex()
  const docs = store.listKnowledgeDocs()
  const totalChars = docs.reduce((a, d) => a + d.chars, 0)
  return {
    built: !!idx.chunks.length,
    builtAt: idx.builtAt,
    mode: idx.mode,
    docCount: docs.length,
    chunkCount: idx.chunks.length,
    totalChars,
    dim: idx.chunks.find((c) => c.vec)?.vec?.length || 0,
    docs,
    embeddingReady: (() => {
      const c = embedConfig(store.getSettings())
      return !!(c.baseURL && c.model)
    })()
  }
}

export function buildIndex({ useEmbedding = true } = {}) {
  const job = newJob('index')
  run(async () => {
    tick(job, '读取典籍', 5, '')
    const docs = store.listKnowledgeDocs().map((d) => store.readKnowledgeDoc(d.id)).filter(Boolean)
    if (!docs.length) throw new Error('典籍库是空的，先导入文本再建索引')
    job.message = `共 ${docs.length} 篇典籍`

    tick(job, '切分段落', 18, '')
    const chunks = []
    for (const d of docs) {
      const pieces = chunkText(d.text)
      pieces.forEach((text, i) => {
        chunks.push({
          id: `${d.id}#${i}`,
          docId: d.id,
          title: d.title,
          seq: i,
          text,
          tokens: tokenize(text)
        })
      })
    }
    job.message = `切成 ${chunks.length} 段`

    tick(job, '建立关键词索引', 38, '')
    const df = new Map()
    for (const c of chunks) {
      new Set(c.tokens).forEach((t) => df.set(t, (df.get(t) || 0) + 1))
    }
    const meta = {
      version: 1,
      builtAt: new Date().toISOString(),
      mode: 'keyword',
      stats: { docCount: docs.length, chunkCount: chunks.length, avgLen: Math.round(chunks.reduce((a, c) => a + c.tokens.length, 0) / (chunks.length || 1)) },
      df: Object.fromEntries(df),
      chunks: chunks.map((c) => ({ id: c.id, docId: c.docId, title: c.title, seq: c.seq, text: c.text, len: c.tokens.length }))
    }

    const cfg = embedConfig(store.getSettings())
    const canEmbed = useEmbedding && cfg.baseURL && cfg.model && (cfg.apiKey || cfg.preset?.keyOptional)
    if (!canEmbed) {
      meta.mode = 'keyword'
      meta.note = cfg.baseURL ? '嵌入服务不可用，已建立关键词索引' : '未配置嵌入服务，仅建立关键词索引'
      writeIndex(meta)
      tick(job, '完成', 100, meta.note)
      job.status = 'done'
      return
    }

    tick(job, '生成向量', 45, '')
    const batch = 8
    const cap = Number(process.env.BUYUN_EMBED_CAP || 600)
    const toEmbed = chunks.slice(0, cap)
    let failed = 0
    for (let i = 0; i < toEmbed.length; i += batch) {
      const slice = toEmbed.slice(i, i + batch)
      try {
        const vectors = await embed({ settings: store.getSettings(), texts: slice.map((c) => c.text) })
        vectors.forEach((v, k) => {
          meta.chunks[i + k].vec = v.map((x) => Math.round(x * 1e5) / 1e5)
        })
      } catch (e) {
        failed += slice.length
        job.logs.push({ at: Date.now(), stage: '生成向量', percent: 45, message: '嵌入中断，其余部分退回关键词检索：' + e.message })
        break
      }
      const percent = 45 + Math.round(((i + slice.length) / toEmbed.length) * 50)
      tick(job, '生成向量', Math.min(percent, 96), `${Math.min(i + slice.length, toEmbed.length)}/${toEmbed.length} 段`)
    }
    meta.mode = failed || !meta.chunks.some((c) => c.vec) ? 'keyword' : 'hybrid'
    meta.embeddedCount = meta.chunks.filter((c) => c.vec).length
    if (chunks.length > cap) meta.note = `向量只覆盖前 ${cap} 段，其余走关键词检索`
    writeIndex(meta)
    tick(job, '完成', 100, meta.mode === 'hybrid' ? `混合索引完成，向量 ${meta.embeddedCount} 段 / 共 ${chunks.length} 段` : '嵌入未完成，已保存关键词索引')
    job.status = 'done'
  }, job)
  return job
}

function run(fn, job) {
  Promise.resolve()
    .then(fn)
    .catch((e) => {
      job.status = 'failed'
      job.error = e instanceof AiError ? e.message : e.message
      job.stage = '失败'
      job.logs.push({ at: Date.now(), stage: '失败', percent: job.percent, message: job.error })
    })
    .finally(() => {
      if (job.status === 'running') job.status = 'done'
      job.finishedAt = Date.now()
    })
}

export function addDoc({ title, text, source }) {
  const id = 'doc-' + crypto.randomBytes(5).toString('hex')
  const doc = {
    id,
    title: String(title || '未命名').trim().slice(0, 60),
    source: String(source || '').slice(0, 200),
    builtin: false,
    text: String(text || ''),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
  store.writeKnowledgeDoc(doc)
  return { id: doc.id, title: doc.title, chars: doc.text.length }
}

function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0
  let d = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    d += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na && nb ? d / Math.sqrt(na * nb) : 0
}

/** 检索：返回 { hits, mode, note } */
export async function search(query, settings, topK = 4) {
  const idx = readIndex()
  if (!idx.chunks.length) return { hits: [], mode: 'none', note: '典籍索引尚未建立' }
  const tokens = tokenize(query)
  const scored = bm25Rank(idx.chunks, tokens, { df: idx.df || null, avgLen: idx.stats?.avgLen || 200 }).map((bm25, i) => ({ i, c: idx.chunks[i], bm25 }))

  const maxBm = Math.max(...scored.map((x) => x.bm25), 0.0001)
  let vecScore = new Array(idx.chunks.length).fill(0)
  let mode = 'keyword'
  let note = ''
  const wantVec = settings?.knowledge?.enabled !== false && idx.mode === 'hybrid'
  if (wantVec) {
    try {
      const [qv] = await embed({ settings, texts: [query] })
      vecScore = idx.chunks.map((c) => Math.max(0, cosine(qv, c.vec)))
      mode = 'hybrid'
    } catch (e) {
      note = '嵌入检索不可用，已退回关键词：' + e.message
    }
  }
  const maxVec = Math.max(...vecScore, 0.0001)
  const final = scored
    .map((x) => ({ ...x, score: (x.bm25 / maxBm) * (mode === 'hybrid' ? 0.5 : 1) + (vecScore[x.i] / maxVec) * (mode === 'hybrid' ? 0.5 : 0) }))
    .filter((x) => x.score > 0.02)
    .sort((a, b2) => b2.score - a.score)
    .slice(0, topK)

  return {
    mode,
    note,
    hits: final.map((f) => ({
      score: Math.round(f.score * 1000) / 1000,
      docId: f.c.docId,
      title: f.c.title,
      text: f.c.text
    }))
  }
}

export function resetIndex() {
  store.removeFile('knowledge/index.json')
  return true
}
