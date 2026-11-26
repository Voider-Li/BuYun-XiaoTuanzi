import * as G from './ganzhi.js'

export const ANALYSIS_STEPS = ['日主旺衰', '格局', '用神', '大运', '综合断语', '综合建议']
export const SYNASTRY_STEPS = ['性格对照', '沟通之道', '冲突化解', '共同成长', '未来八天', '综合建议']

const DIM_ORDER = ['性格', '事业', '财运', '婚姻', '健康']

function splitRow(line) {
  return line
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
    .split('|')
    .map((c) => c.trim())
}

export function parseTable(text) {
  const rows = String(text || '')
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith('|'))
    .map((l) => l.trim())
    .filter((l) => !/^\|[\s:|-]+\|?$/.test(l))
  return rows.map(splitRow)
}

export function parseSections(markdown, titles) {
  const raw = String(markdown || '').replace(/\r\n/g, '\n')
  const map = new Map()
  const lines = raw.split('\n')
  let current = null
  let buffer = []
  const flush = () => {
    if (current) map.set(current, buffer.join('\n').trim())
    buffer = []
  }
  for (const line of lines) {
    const m = line.match(/^#{1,4}\s*(.+?)\s*$/)
    if (m) {
      const hit = titles.find((t) => m[1].replace(/[：:、\s]/g, '').includes(t.replace(/\s/g, '')))
      flush()
      current = hit || null
      continue
    }
    if (current) buffer.push(line)
  }
  flush()
  return map
}

function layerOf(body) {
  const text = String(body || '').trim()
  const wen = text.match(/【文言】\s*([\s\S]*?)(?=\n\s*【白话】|$)/)
  const bai = text.match(/【白话】\s*([\s\S]*)$/)
  if (wen || bai) {
    return {
      wenyan: (wen?.[1] || '').trim(),
      baihua: (bai?.[1] || '').trim(),
      raw: text
    }
  }
  const parts = text.split(/\n{2,}/)
  if (parts.length >= 2) return { wenyan: parts[0].trim(), baihua: parts.slice(1).join('\n\n').trim(), raw: text }
  return { wenyan: '', baihua: text, raw: text }
}

export function parseAnalysis(markdown) {
  const map = parseSections(markdown, ANALYSIS_STEPS)
  const steps = ANALYSIS_STEPS.map((title) => {
    const body = map.get(title) || ''
    if (title === '综合断语') {
      const rows = parseTable(body).filter((r) => r.length >= 3)
      const matched = DIM_ORDER.map((dim) => {
        const row = rows.find((r) => (r[0] || '').includes(dim))
        return row ? { dim: row[0], wenyan: row[1] || '', baihua: row[2] || '' } : { dim, wenyan: '', baihua: '本次生成未覆盖该维度。' }
      })
      const extra = body.replace(/^[|\s:-]+$/gm, '')
      return { title, kind: 'table', rows: matched, raw: extra.trim() }
    }
    if (title === '综合建议') {
      const items = body
        .split(/\r?\n/)
        .map((l) => l.replace(/^\s*(?:[-*]|\d+[.、)])\s*/, '').trim())
        .filter((l) => l && !/^【/.test(l))
      return { title, kind: 'list', items: items.length ? items : [body.trim()], raw: body }
    }
    return { title, kind: 'layer', ...layerOf(body) }
  })
  const missing = steps.filter((s) => (s.kind === 'layer' ? !s.raw : s.kind === 'list' ? !s.items.join('').trim() : !s.rows.some((r) => r.wenyan || r.baihua)))
  return { steps, missing: missing.map((m) => m.title) }
}

export function parseSynastry(markdown, days) {
  const map = parseSections(markdown, SYNASTRY_STEPS)
  const out = {
    traits: [],
    comm: '',
    conflict: '',
    growth: '',
    dayNotes: [],
    advice: []
  }
  const traitRows = parseTable(map.get('性格对照') || '').filter((r) => r.length >= 4)
  const wanted = ['核心特质', '情感模式', '价值观', '沟通风格']
  wanted.forEach((label) => {
    const row = traitRows.find((r) => (r[0] || '').includes(label))
    out.traits.push(row ? { label, a: row[1] || '', b: row[2] || '', mix: row[3] || '' } : { label, a: '—', b: '—', mix: '本次生成未覆盖。' })
  })
  out.comm = (map.get('沟通之道') || '').trim()
  out.conflict = (map.get('冲突化解') || '').trim()
  out.growth = (map.get('共同成长') || '').trim()
  const dayRows = parseTable(map.get('未来八天') || '').filter((r) => r.length >= 3 && /\d{4}-\d{2}-\d{2}/.test(r.join('')))
  out.dayNotes = days.map((d) => {
    const row = dayRows.find((r) => r.join(' ').includes(d.date))
    const note = row ? row[row.length - 1] : ''
    return { ...d, note: note && !/^\d+$/.test(note.trim()) ? note.trim() : '' }
  })
  out.advice = (map.get('综合建议') || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*]|\d+[.、)])\s*/, '').trim())
    .filter((l) => l && !/^\|/.test(l))
  out.empty = !out.comm && !out.conflict && !out.growth && !out.advice.length
  return out
}

/** 校验 AI 返回的每日运势 JSON，缺字段就补，结构坏掉则返回 null */
export function normalizeDaily(json, local) {
  if (!json || typeof json !== 'object') return null
  const pick = (v) => (typeof v === 'string' && v.trim() ? v.trim() : '')
  const scoreOf = (v) => {
    if (typeof v !== 'number' && typeof v !== 'string') return null
    if (typeof v === 'string' && !v.trim()) return null
    const n = Number(v)
    return Number.isFinite(n) ? Math.round(G.clamp(n, 0, 100)) : null
  }
  const dims = {}
  let touched = false
  for (const key of ['romance', 'career', 'wealth', 'health']) {
    const raw = json.dims?.[key] ?? json[key]
    const text = typeof raw === 'string' ? raw.trim() : pick(raw?.text)
    const score = scoreOf(raw?.score ?? json[`${key}Score`])
    if (!text || score === null) touched = true
    const finalScore = score ?? local.dims[key].score
    dims[key] = {
      key,
      label: local.dims[key].label,
      score: finalScore,
      stars: G.todayScoreOf(finalScore),
      level: G.dimensionLevelOf(finalScore),
      text: text || local.dims[key].text
    }
  }
  const summary = pick(json.overall?.summary) || pick(json.summary)
  if (!summary) return null
  const overallScore = scoreOf(json.overall?.score ?? json.overallScore ?? json.score)
  if (overallScore === null) touched = true
  const finalOverall = overallScore ?? local.overall.score
  const yi = Array.isArray(json.yi) ? json.yi.map(pick).filter(Boolean).slice(0, 6) : []
  const ji = Array.isArray(json.ji) ? json.ji.map(pick).filter(Boolean).slice(0, 6) : []
  const advice = pick(json.advice)
  if (yi.length < 3 || ji.length < 2 || !advice) touched = true
  return {
    ...local,
    source: touched ? 'mixed' : 'ai',
    overall: {
      ...local.overall,
      score: finalOverall,
      stars: G.todayScoreOf(finalOverall),
      todayScore: G.todayScoreOf(finalOverall),
      level: G.todayLevelOf(finalOverall),
      summary
    },
    dims,
    actions: { yi: yi.length >= 3 ? yi : local.actions.yi, ji: ji.length >= 2 ? ji : local.actions.ji },
    advice: advice || local.advice
  }
}

export function normalizeMonthly(json, local) {
  if (!json || typeof json !== 'object') return null
  const overview = typeof json.overview === 'string' ? json.overview : json.overview?.text
  if (!overview || !overview.trim()) return null
  const weeks = local.weeks.map((w, i) => ({
    ...w,
    summary: (typeof json.weeks?.[i] === 'string' ? json.weeks[i] : json.weeks?.[i]?.summary) || w.summary
  }))
  const noteMap = new Map()
  for (const d of json.days || []) {
    if (!d) continue
    const date = typeof d === 'string' ? '' : String(d.date || '').trim()
    const note = typeof d === 'string' ? d : String(d.note || '').trim()
    if (date && note) noteMap.set(date.slice(0, 10), note)
  }
  const days = local.days.map((d) => ({ ...d, note: noteMap.get(d.date) || d.note }))
  const filled = days.filter((d) => noteMap.get(d.date)).length
  return {
    ...local,
    source: filled >= days.length * 0.6 ? 'ai' : 'mixed',
    overview: { ...local.overview, text: overview.trim() },
    weeks,
    days,
    advice: Array.isArray(json.advice) ? json.advice.map((a) => String(a).trim()).filter(Boolean) : []
  }
}
