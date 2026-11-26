/**
 * 典籍检索的共用内核：分词、切块、BM25 打分、引文格式。
 * Node 版（rag.js）和站点版（web/rag.ts）都从这里取，避免两端排序规则跑偏。
 */

const TERMS = [
  '正官', '七杀', '偏官', '正印', '偏印', '枭神', '食神', '伤官', '正财', '偏财', '比肩', '劫财', '羊刃', '建禄',
  '用神', '喜神', '忌神', '闲神', '调候', '通根', '透干', '身强', '身弱', '中和', '从格', '从财', '从杀', '化气',
  '桃花', '咸池', '驿马', '华盖', '将星', '天乙', '文昌', '劫煞', '亡神', '空亡', '魁罡', '红鸾', '天喜', '金舆',
  '三合', '三会', '六合', '六冲', '六害', '三刑', '自刑', '相刑', '拱局', '纳音', '本气', '中气', '余气', '月令',
  '大运', '流年', '流月', '流日', '起运', '长生', '帝旺', '墓库', '十二宫', '五行', '生克', '制化', '格局',
  '天干', '地支', '日主', '日元', '身宫', '命宫', '胎元', '穷通', '滴天髓', '三命', '子平', '神煞', '黄历', '宜忌'
]
const termsDesc = [...TERMS].sort((a, b) => b.length - a.length)

export function tokenize(text) {
  const cleaned = String(text || '').replace(/\s+/g, '')
  const tokens = []
  for (const t of termsDesc) {
    let idx = cleaned.indexOf(t)
    while (idx >= 0) {
      tokens.push('T:' + t)
      idx = cleaned.indexOf(t, idx + t.length)
    }
  }
  for (let i = 0; i < cleaned.length - 1; i++) {
    const a = cleaned[i]
    const b = cleaned[i + 1]
    if (/[，。、；：？！,.;:?!()（）《》「」\d]/.test(a + b)) continue
    tokens.push(a + b)
  }
  for (const ch of cleaned) {
    if (/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥金木水火土]/.test(ch)) tokens.push('U:' + ch)
  }
  return tokens
}

export function chunkText(text, target = 320, overlap = 40) {
  const paragraphs = String(text)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
  const chunks = []
  let buf = ''
  const flush = () => {
    if (buf.trim().length >= 30) chunks.push(buf.trim())
    else if (buf.trim() && !chunks.length) chunks.push(buf.trim())
    buf = ''
  }
  for (const para of paragraphs) {
    if ((buf + para).length > target) {
      flush()
      if (para.length > target) {
        let rest = para
        while (rest.length > target) {
          chunks.push(rest.slice(0, target))
          rest = rest.slice(target - overlap)
        }
        buf = rest
        continue
      }
    }
    buf += (buf ? '\n' : '') + para
  }
  flush()
  return chunks
}

/** 内置典籍的 txt 约定：首行书名，次行可选「来源：」 */
export function parseSeedDoc(fileName, raw) {
  const body = String(raw || '').replace(/^﻿/, '')
  const lines = body.split(/\r?\n/)
  const base = fileName.replace(/\.[^.]+$/, '')
  const title = (lines[0] || '').replace(/^#\s*/, '') || base
  const source = (lines[1] || '').replace(/^来源[:：]\s*/, '') || '公共领域古籍原文'
  const text = lines.slice(lines[1] && lines[1].startsWith('来源') ? 2 : 1).join('\n').trim()
  return { title, source, text }
}

/** 文档级词频：包含该词的块数，用于 idf */
export function dfOf(chunks) {
  const df = {}
  for (const c of chunks) {
    const seen = new Set(tokenize(c.text))
    for (const t of seen) df[t] = (df[t] || 0) + 1
  }
  return df
}

/**
 * BM25 打分。k1/b 与阈值沿用改造前 rag.js 里写死的那组参数，
 * 传入 df/avgLen 时按已存索引计算，否则现算，两端结果一致。
 */
export function bm25Rank(chunks, tokens, { df = null, avgLen = 0 } = {}) {
  const N = chunks.length
  const k1 = 1.4
  const b = 0.72
  const dfMap = df || dfOf(chunks)
  const avg = avgLen || Math.max(1, Math.round(chunks.reduce((a, c) => a + (c.len || String(c.text || '').length), 0) / (N || 1)))
  const tfMap = new Map()
  tokens.forEach((t) => tfMap.set(t, (tfMap.get(t) || 0) + 1))
  return chunks.map((c) => {
    let s = 0
    const tf = new Map()
    tokenize(c.text).forEach((t) => tf.set(t, (tf.get(t) || 0) + 1))
    for (const [t, qf] of tfMap) {
      const f = tf.get(t)
      if (!f) continue
      const idf = Math.log(1 + (N - (dfMap[t] || 0) + 0.5) / ((dfMap[t] || 0) + 0.5))
      s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * ((c.len || avg) / avg)))) * Math.log(1 + qf)
    }
    return s
  })
}

export function formatHits(hits) {
  if (!hits?.length) return ''
  return hits.map((h, i) => `〔${i + 1}〕《${h.title}》\n${h.text}`).join('\n\n')
}

export { TERMS }
