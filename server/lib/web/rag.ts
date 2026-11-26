/**
 * 典籍库与检索（站点版）：种子典籍打包进浏览器，首次检索时构建索引，
 * 后续查询直接走内存。没有 embedding，只用 BM25 关键词打分。
 */
import { tokenize, chunkText, bm25Rank, formatHits, parseSeedDoc } from '../rag-core.js'
import * as store from '../store.js'

export { tokenize, chunkText, formatHits }

const seedGlob = import.meta.glob('../../knowledge/seed/*.txt', { query: '?raw', import: 'default' })

let corpusCache: { chunks: any[]; df: Record<string, number>; avgLen: number } | null = null

async function buildCorpus() {
  if (corpusCache) return corpusCache
  const docs: any[] = []
  for (const [path, loader] of Object.entries(seedGlob)) {
    const text = await loader() as string
    const { title, source, text: body } = parseSeedDoc(path.split('/').pop()!, text)
    if (body.length < 40) continue
    const id = 'builtin-' + path.split('/').pop()!.replace('.txt', '')
    docs.push({ id, title, source, builtin: true, text: body, createdAt: '', updatedAt: '' })
  }
  const chunks: any[] = []
  for (const d of docs) {
    const pieces = chunkText(d.text)
    pieces.forEach((text, i) => {
      chunks.push({
        id: `${d.id}#${i}`,
        docId: d.id,
        title: d.title,
        seq: i,
        text,
        tokens: tokenize(text),
        len: tokenize(text).length
      })
    })
  }
  const df: Record<string, number> = {}
  for (const c of chunks) {
    const seen = new Set(c.tokens)
    for (const t of seen) df[t] = (df[t] || 0) + 1
  }
  const avgLen = Math.round(chunks.reduce((a, c) => a + c.len, 0) / (chunks.length || 1))
  corpusCache = { chunks, df, avgLen }
  return corpusCache
}

export function ensureSeedDocs() {
  return 0
}

export function indexStatus() {
  return {
    built: !!corpusCache,
    builtAt: null,
    mode: 'keyword',
    docCount: Object.keys(seedGlob).length,
    chunkCount: corpusCache?.chunks.length || 0,
    totalChars: 0,
    dim: 0,
    docs: [],
    embeddingReady: false
  }
}

export function jobState() {
  return null
}

export function buildIndex() {
  return { id: 'web', type: 'index', status: 'done', stage: '完成', percent: 100, message: '浏览器端无需构建索引', error: null, startedAt: Date.now(), finishedAt: Date.now(), logs: [] }
}

export function addDoc({ title, text, source }: { title?: string; text?: string; source?: string }) {
  const id = 'doc-' + Math.random().toString(36).slice(2, 12)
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
  corpusCache = null
  return { id: doc.id, title: doc.title, chars: doc.text.length }
}

export async function search(query: string, settings: any, topK = 4) {
  const corpus = await buildCorpus()
  const tokens = tokenize(query)
  const scores = bm25Rank(corpus.chunks, tokens, { df: corpus.df, avgLen: corpus.avgLen })
  const scored = scores.map((bm25, i) => ({ i, c: corpus.chunks[i], bm25 }))
  const maxBm = Math.max(...scored.map((x) => x.bm25), 0.0001)
  const final = scored
    .map((x) => ({ ...x, score: x.bm25 / maxBm }))
    .filter((x) => x.score > 0.02)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
  return {
    mode: 'keyword',
    note: '',
    hits: final.map((f) => ({
      score: Math.round(f.score * 1000) / 1000,
      docId: f.c.docId,
      title: f.c.title,
      text: f.c.text
    }))
  }
}

export function resetIndex() {
  corpusCache = null
  return true
}
