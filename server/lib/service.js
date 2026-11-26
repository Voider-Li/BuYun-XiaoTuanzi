import { buildChart, chartKey, dayInfo, ganZhiOfDate } from './chart.js'
import { hashSeed } from './ganzhi.js'
import { todayStr as localToday } from './astro.js'
import { dailyFun as dailyFunOf } from './fun.js'
import { localDailyFortune, localMonthFortune, monthScores } from './local-fortune.js'
import { synastry, synastryDays } from './synastry.js'
import { newSeed, buildReading, verifyDeal, recordKey, spreadByKey } from './tarot.js'
import { dailyPrompt, analysisPrompt, synastryPrompt, monthlyPrompt, chatMessages, tarotPrompt, chartBrief, DEFAULT_PERSONA, DISCLAIMER } from './prompts.js'
import { complete, stream, aiReady, AiError } from './ai.js'
import { parseAnalysis, parseSynastry, normalizeDaily, normalizeMonthly } from './parse.js'
import * as rag from './rag.js'
import * as store from './store.js'

export function chartOptions(settings) {
  return { sect: settings?.ui?.ziShiSect === 1 ? 1 : 2, centralMeridian: settings?.ui?.centralMeridian ?? 120 }
}

export function findPerson(id) {
  const db = store.getPeople()
  return db.items.find((p) => p.id === id) || null
}

export function chartOf(person, settings) {
  return buildChart(person, chartOptions(settings))
}

export function resolvePerson(personId, settings) {
  const person = personId === 'active' ? findPerson(store.getSettings().activePersonId) || store.getPeople().items[0] : findPerson(personId)
  if (!person) throw Object.assign(new Error('找不到该人物档案'), { status: 404 })
  return person
}

async function knowledgeFor(query, settings) {
  if (!settings?.knowledge?.enabled) return { text: '', mode: 'off', hits: [] }
  if (!query) return { text: '', mode: 'idle', hits: [] }
  try {
    const r = await rag.search(query, settings, settings.knowledge.topK || 4)
    return { text: rag.formatHits(r.hits), mode: r.mode, hits: r.hits.map((h) => ({ title: h.title, score: h.score })), note: r.note }
  } catch (e) {
    return { text: '', mode: 'error', hits: [], note: e.message }
  }
}

/** 每日运势：缓存优先，AI 生成评分与文案，失败时回落本地规则 */
export async function dailyFortune(personId, date, { refresh = false } = {}) {
  const settings = store.getSettings()
  const person = resolvePerson(personId, settings)
  const chart = chartOf(person, settings)
  const promptKey = hashSeed(JSON.stringify({
    version: 2,
    persona: settings.persona,
    provider: settings.ai.provider,
    baseURL: settings.ai.baseURL,
    model: settings.ai.model
  })).toString(36)
  const key = `${person.id}--${date}--v2--${promptKey}`
  const cached = store.readCache('daily', key)
  if (!refresh && cached && cached.chartKey === chart.chartKey && cached.data?.version === 2) {
    return { ...cached.data, cached: true }
  }
  const local = localDailyFortune(chart, date)
  if (!aiReady(settings)) {
    return { ...local, cached: false, aiSkipped: '尚未配置 AI 接口，当前为本地命理规则推导结果' }
  }
  try {
    const { system, user } = dailyPrompt({ chart, day: localTransitBrief(chart, date, local), persona: settings.persona })
    const { text } = await complete({ settings, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], json: true, temperature: 0.35, maxTokens: 1800 })
    const merged = normalizeDaily(typeof text === 'string' ? JSON.parse(text) : text, local)
    if (!merged) throw new AiError('AI 返回结构不完整', 'badjson')
    const record = { ...merged, generatedAt: new Date().toISOString(), aiModel: settings.ai.model }
    store.writeCache('daily', key, { chartKey: chart.chartKey, savedAt: record.generatedAt, data: record })
    return { ...record, cached: false }
  } catch (e) {
    if (e.name === 'AbortError') throw e
    const record = { ...local, generatedAt: new Date().toISOString(), fallbackReason: e.message, aiModel: null }
    store.writeCache('daily', key, { chartKey: chart.chartKey, savedAt: record.generatedAt, data: record })
    return { ...record, cached: false }
  }
}

function localTransitBrief(chart, date, fortune) {
  return {
    date,
    gz: fortune.ganzhi,
    almanac: fortune.almanac,
    dayGan: fortune.ganzhi.day[0],
    dayZhi: fortune.ganzhi.day[1],
    dayWx: fortune.dayWx,
    shiShen: fortune.shiShen,
    role: fortune.role,
    relations: fortune.relations,
    daYun: fortune.daYun,
    scores: fortune.overall
      ? { overall: fortune.overall.score, romance: fortune.dims.romance.score, career: fortune.dims.career.score, wealth: fortune.dims.wealth.score, health: fortune.dims.health.score, level: fortune.overall.level }
      : {},
    lucky: fortune.lucky,
    actions: fortune.actions
  }
}

/** 趣占：整页本地推导，不走 AI、不写缓存，同一人同一天恒定 */
export function dailyFun(personId, date) {
  const settings = store.getSettings()
  const person = resolvePerson(personId, settings)
  const chart = chartOf(person, settings)
  return dailyFunOf(chart, date || localToday())
}

function chartForTarot(personId, settings) {
  try {
    const person = resolvePerson(personId || 'active', settings)
    return { chart: chartOf(person, settings), personId: person.id, personName: person.name }
  } catch {
    return { chart: null, personId: 'anon', personName: '' }
  }
}

/**
 * 封牌（第一步）：先把牌洗好、种子写死并封存，只回一个种子摘要。
 * 完整 seed 不下发，避免用户按牌序去挑想要的牌；翻牌之后再公开。
 */
export function sealTarot({ personId, question, spreadKey, reversals = true, date } = {}) {
  const settings = store.getSettings()
  const q = String(question || '').trim().slice(0, 200)
  if (q.length < 4) throw Object.assign(new Error('问题写具体一点，至少 4 个字'), { status: 400 })
  const { chart, personId: pid, personName } = chartForTarot(personId, settings)
  const dateStr = date || localToday()
  const key = recordKey(pid, dateStr, q)
  const hit = store.readCache('tarot', key)
  if (hit?.data?.cards?.length) return { done: true, record: { ...hit.data, cached: true } }
  const { seed, entropy, factor } = newSeed(chart, dateStr)
  const spread = spreadByKey(spreadKey)
  const stub = {
    version: 1,
    key,
    question: q,
    date: dateStr,
    at: new Date().toISOString(),
    spread: { key: spread.key, label: spread.label, hint: spread.hint, count: spread.count },
    reversals: !!reversals,
    seed: { full: seed, short: seed.slice(0, 8), entropy, factor },
    personId: pid,
    personName,
    cards: []
  }
  store.writeCache('tarot', key, { chartKey: chart?.chartKey || 'anon', savedAt: stub.at, data: stub })
  return {
    done: false,
    key,
    count: spread.count,
    spread: stub.spread,
    sealedAt: stub.at,
    seedShort: seed.slice(0, 8),
    factor
  }
}

/** 翻牌（第二步）：用户点的只是位置，牌序在封牌那一步就定死了 */
export function revealTarot({ key, picks } = {}) {
  const settings = store.getSettings()
  const hit = store.readCache('tarot', key)
  const stub = hit?.data
  if (!stub) throw Object.assign(new Error('找不到这局牌，请重新封牌'), { status: 404 })
  if (stub.cards?.length) return { ...stub, cached: true }
  const { chart } = chartForTarot(stub.personId, settings)
  const record = buildReading({
    question: stub.question,
    spreadKey: stub.spread.key,
    picks: Array.isArray(picks) ? picks : [],
    seed: stub.seed.full,
    entropy: stub.seed.entropy,
    factor: stub.seed.factor,
    reversals: stub.reversals,
    chart,
    dateStr: stub.date,
    at: stub.at
  })
  record.key = stub.key
  record.personId = stub.personId
  record.personName = stub.personName
  record.sealedAt = stub.at
  store.writeCache('tarot', stub.key, { chartKey: chart?.chartKey || 'anon', savedAt: stub.at, data: record })
  return { ...record, cached: false }
}

export function tarotHistory(personId) {
  const pid = personId ? String(personId) : ''
  return store.listCacheMeta('tarot')
    .map((d) => d.data || d)
    .filter((r) => !pid || String(r.personId) === pid)
    .map((r) => ({
      key: r.key,
      at: r.at,
      date: r.date,
      question: r.question,
      spread: r.spread?.label || '',
      cards: (r.cards || []).map((c) => `${c.name}${c.reversed ? '逆' : ''}`).join(' '),
      seedShort: r.seed?.short || ''
    }))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, 30)
}

export function tarotPeek(key) {
  const hit = store.readCache('tarot', key)
  return hit?.data ? { ...hit.data, cached: true } : null
}

/** 复核：把存档 seed 重新跑一遍洗牌，和记录的牌面逐张比对 */
export function tarotVerify(key) {
  const hit = store.readCache('tarot', key)
  if (!hit?.data) throw Object.assign(new Error('找不到这局牌'), { status: 404 })
  const r = hit.data
  const { match, rows } = verifyDeal(r.seed.full, r.reversals, r.cards)
  return { key, match, seed: r.seed.full, rows, question: r.question, spread: r.spread.label }
}

/** AI 按语：只把已封存的牌交给模型写散文，结果按 seed 缓存，不重复消耗 */
export async function tarotGloss({ key, onDelta, signal } = {}) {
  const settings = store.getSettings()
  const hit = store.readCache('tarot', key)
  if (!hit?.data) throw Object.assign(new Error('找不到这局牌，请先抽牌'), { status: 404 })
  const record = hit.data
  if (record.gloss) return { ...record, glossCached: true }
  if (!aiReady(settings)) throw new AiError('按语需要 AI 接口，请先到设置里配置；本地解读本身不依赖它', 'unconfigured')
  const { chart } = chartForTarot(record.personId, settings)
  const knowledge = await knowledgeFor(`${record.question} 塔罗 牌阵`, settings)
  const { system, user } = tarotPrompt({ record, chart, persona: settings.persona, knowledge: knowledge.text })
  const { text } = await stream({
    settings,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    signal,
    onDelta,
    temperature: 0.85,
    maxTokens: 1400
  })
  const next = { ...record, gloss: text.trim(), glossModel: settings.ai.model, glossAt: new Date().toISOString() }
  store.writeCache('tarot', key, { chartKey: hit.chartKey, savedAt: next.glossAt, data: next })
  return { ...next, cached: false }
}

/** 月度运势：整月一次调用 */
export async function monthlyFortune(personId, year, month, { refresh = false } = {}) {
  const settings = store.getSettings()
  const person = resolvePerson(personId, settings)
  const chart = chartOf(person, settings)
  const ym = `${year}-${String(month).padStart(2, '0')}`
  const key = `${person.id}--${ym}`
  const cached = store.readCache('monthly', key)
  if (!refresh && cached && cached.chartKey === chart.chartKey && cached.data) return { ...cached.data, cached: true }

  const local = localMonthFortune(chart, Number(year), Number(month))
  if (!aiReady(settings)) return { ...local, cached: false, aiSkipped: '尚未配置 AI 接口，当前为本地命理规则推导结果' }

  const days = monthScores(chart, Number(year), Number(month))
  const gz = ganZhiOfDate(`${year}-${String(month).padStart(2, '0')}-01`)
  try {
    const { system, user } = monthlyPrompt({
      chart,
      days: days.map((d) => ({ ...d })),
      weeks: { avg: local.overview.score, list: local.weeks.map((w) => ({ index: w.index, range: w.range, score: w.score, best: { date: w.best, score: dayScore(days, w.best) }, worst: { date: w.worst, score: dayScore(days, w.worst) } })) },
      ym: { year, month, yearGZ: gz.year, monthGZ: gz.month },
      persona: settings.persona
    })
    const { text } = await complete({ settings, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], json: true, temperature: 0.7, maxTokens: 4000 })
    const merged = normalizeMonthly(typeof text === 'string' ? JSON.parse(text) : text, local)
    if (!merged) throw new AiError('月度结果解析失败', 'badjson')
    const record = { ...merged, generatedAt: new Date().toISOString(), aiModel: settings.ai.model }
    store.writeCache('monthly', key, { chartKey: chart.chartKey, savedAt: record.generatedAt, data: record })
    return { ...record, cached: false }
  } catch (e) {
    if (e.name === 'AbortError') throw e
    const record = { ...local, generatedAt: new Date().toISOString(), fallbackReason: e.message, aiModel: null }
    store.writeCache('monthly', key, { chartKey: chart.chartKey, savedAt: record.generatedAt, data: record })
    return { ...record, cached: false }
  }
}

function dayScore(days, date) {
  return days.find((d) => d.date === date)?.score || 0
}

/** 命盘分析：流式生成 + 结构化缓存 */
export async function analysisGenerate(personId, { onDelta, signal } = {}) {
  const settings = store.getSettings()
  if (!aiReady(settings)) throw new AiError('命盘分析需要 AI 接口，请先到设置中配置', 'unconfigured')
  const person = resolvePerson(personId, settings)
  const chart = chartOf(person, settings)
  const knowledge = await knowledgeFor(`${chart.geJu.name} ${chart.dayMaster.name} ${chart.yongShen.xi.join(' ')} ${chart.strength.level}`, settings)
  const { system, user } = analysisPrompt({ chart, persona: settings.persona, knowledge: knowledge.text })
  const { text } = await stream({
    settings,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    signal,
    onDelta,
    temperature: 0.8,
    maxTokens: 4000
  })
  const parsed = parseAnalysis(text)
  const record = {
    personId: person.id,
    name: person.name,
    chartKey: chart.chartKey,
    createdAt: new Date().toISOString(),
    raw: text,
    steps: parsed.steps,
    missing: parsed.missing,
    disclaimer: DISCLAIMER,
    aiModel: settings.ai.model,
    knowledge: knowledge.mode === 'off' ? null : { mode: knowledge.mode, hits: knowledge.hits, note: knowledge.note }
  }
  store.writeCache('analysis', person.id, record)
  return record
}

export function analysisCached(personId) {
  const settings = store.getSettings()
  const person = findPerson(personId)
  if (!person) return null
  const chart = chartOf(person, settings)
  const hit = store.readCache('analysis', person.id)
  if (!hit) return null
  if (hit.chartKey !== chart.chartKey) return { stale: true, reason: '出生信息已修改，需重新生成', createdAt: hit.createdAt, steps: hit.steps, raw: hit.raw, name: person.name, personId: person.id }
  return { ...hit, name: person.name, personId: person.id, stale: false }
}

function personLikeFrom(spec, settings) {
  if (spec?.personId) {
    const p = resolvePerson(spec.personId, settings)
    return { person: p, saved: true }
  }
  if (!spec?.draft?.birth?.year) throw Object.assign(new Error('请填写出生信息'), { status: 400 })
  return { person: { ...spec.draft, id: spec.draft.id || 'draft' }, saved: false }
}

/** 合盘：草稿不落档，两人都已存档时才缓存 */
export async function synastryGenerate(specA, specB, { refresh = false, onDelta, signal } = {}) {
  const settings = store.getSettings()
  const a = personLikeFrom(specA, settings)
  const b = personLikeFrom(specB, settings)
  const chartA = chartOf(a.person, settings)
  const chartB = chartOf(b.person, settings)
  const today = new Date()
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const pair = [[String(a.person.id), chartA.chartKey], [String(b.person.id), chartB.chartKey]].sort((x, y) => (x[0] < y[0] ? -1 : 1))
  const key = `${pair[0][0]}--${pair[1][0]}--${pair[0][1]}--${pair[1][1]}`
  if (a.saved && b.saved) {
    const cached = store.readCache('synastry', key)
    if (!refresh && cached?.data) return { ...cached.data, cached: true }
  }
  const syn = synastry(chartA, chartB)
  const days = synastryDays(chartA, chartB, todayStr, 8)
  if (!aiReady(settings)) throw new AiError('合盘解读需要 AI 接口，请先到设置中配置', 'unconfigured')
  const knowledge = await knowledgeFor(`合盘 ${chartA.dayMaster.name} ${chartB.dayMaster.gan} ${syn.level}`, settings)
  const { system, user } = synastryPrompt({ chartA, chartB, syn, days, persona: settings.persona, knowledge: knowledge.text })
  const { text } = await stream({
    settings,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    signal,
    onDelta,
    temperature: 0.8,
    maxTokens: 3600
  })
  const parsed = parseSynastry(text, days)
  const record = {
    a: { id: a.person.id, name: chartA.name, pillars: chartA.pillars.map((x) => x.ganZhi).join(' '), dayMaster: chartA.dayMaster.name, saved: a.saved },
    b: { id: b.person.id, name: chartB.name, pillars: chartB.pillars.map((x) => x.ganZhi).join(' '), dayMaster: chartB.dayMaster.name, saved: b.saved },
    score: syn.score,
    level: syn.level,
    dims: syn.dims,
    role: syn.role,
    parsed,
    days: parsed.dayNotes,
    raw: text,
    createdAt: new Date().toISOString(),
    disclaimer: DISCLAIMER,
    key
  }
  if (a.saved && b.saved) store.writeCache('synastry', key, { chartKey: key, savedAt: record.createdAt, data: record })
  return { ...record, cached: false }
}

export function chatGenerate({ personId, history = [], question, signal, onDelta }) {
  return (async () => {
    const settings = store.getSettings()
    if (!aiReady(settings)) throw new AiError('AI 聊天需要先在设置里配置接口', 'unconfigured')
    let chart = null
    try {
      const person = resolvePerson(personId || 'active', settings)
      chart = chartOf(person, settings)
    } catch {
      chart = null
    }
    const knowledge = chart && settings.knowledge?.enabled ? await knowledgeFor(question, settings) : { text: '', mode: 'off', hits: [] }
    const messages = chatMessages({ chart, history: history.slice(-12), question, knowledge: knowledge.text, persona: settings.persona })
    const meta = {
      target: chart ? { name: chart.name, pillars: chart.pillars.map((x) => x.ganZhi).join(' '), dayMaster: chart.dayMaster.name, yongShen: chart.yongShen.xi } : null,
      knowledge: { mode: knowledge.mode, hits: knowledge.hits || [], note: knowledge.note }
    }
    if (onDelta) onDelta.meta(meta)
    const { text } = await stream({ settings, messages, signal, onDelta: onDelta?.text, temperature: 0.85, maxTokens: 1600 })
    return { text, meta }
  })()
}

export function chatSummary(personId) {
  const settings = store.getSettings()
  try {
    const person = resolvePerson(personId || 'active', settings)
    const chart = chartOf(person, settings)
    return { ok: true, name: chart.name, brief: chartBrief(chart), pillars: chart.pillars.map((x) => x.ganZhi).join(' '), dayMaster: chart.dayMaster.name, yongShen: chart.yongShen.xi }
  } catch (e) {
    return { ok: false, error: e.message }
  }
}

export { chartBrief, DEFAULT_PERSONA, DISCLAIMER, dayInfo }
