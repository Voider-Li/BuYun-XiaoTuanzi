/**
 * 接口处理体：Express 适配层（routes.js）与站点本地引擎（src/engine）共用这一份。
 * 约定：handler 只吃 { query, body, params }，只回数据；出错抛带 status 的 Error，
 * 由两侧适配层各自转成 HTTP 响应或前端异常。平台差异只允许出现在 store.backend.*。
 */
import * as store from './lib/store.js'
import * as service from './lib/service.js'
import { buildChart, dayInfo, ganZhiOfDate } from './lib/chart.js'
import { lunarToSolar, solarToLunar, todayStr, validateSolarDate, validateLunarDate } from './lib/astro.js'
import { PROVIDERS, EMBED_PROVIDERS, testConnection, aiReady } from './lib/ai.js'
import * as rag from './lib/rag.js'
import { synastry } from './lib/synastry.js'
import { SPREADS, TAROT_DISCLAIMER, suggestSpread } from './lib/tarot.js'
import { LENSES } from './lib/tarot-spreads.js'
import { DECK_SIZE } from './lib/tarot-deck.js'
import { SUGGESTED_QUESTIONS, DEFAULT_PERSONA, DISCLAIMER } from './lib/prompts.js'

export function fail(message, status = 400, extra = {}) {
  return Object.assign(new Error(message), { status, ...extra })
}

const today = (date = new Date()) => todayStr(date)
export { today }

const CACHE_KINDS = ['daily', 'analysis', 'synastry', 'monthly', 'tarot']

export function cleanPerson(input, base = {}) {
  const b = input.birth || {}
  const year = Number(b.year)
  const month = Number(b.month)
  const day = Number(b.day)
  const hour = Number(b.hour ?? 0)
  const minute = Number(b.minute ?? 0)
  const calendarType = input.calendarType === 'lunar' ? 'lunar' : 'solar'
  const leapMonth = !!input.leapMonth
  if (!String(input.name || '').trim()) throw fail('请填写姓名')
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw fail('出生时间不合法')
  }
  if (calendarType === 'lunar') validateLunarDate(year, leapMonth ? -Math.abs(month) : month, day)
  else validateSolarDate(year, month, day)
  const rawLng = input.longitude
  const longitude = rawLng === '' || rawLng === null || rawLng === undefined ? null : Number(rawLng)
  if (longitude !== null && (Number.isNaN(longitude) || longitude < -180 || longitude > 180)) {
    throw fail('经度需在 -180 到 180 之间')
  }
  return {
    ...base,
    name: String(input.name).trim().slice(0, 20),
    gender: input.gender === 'female' ? 'female' : 'male',
    relation: String(input.relation || '').trim().slice(0, 12),
    calendarType,
    leapMonth,
    birth: {
      year,
      month,
      day,
      hour,
      minute
    },
    birthPlace: String(input.birthPlace || '').trim().slice(0, 30),
    longitude,
    birthTimeKnown: input.birthTimeKnown !== false,
    note: String(input.note || '').trim().slice(0, 60)
  }
}

const IS_WEB = typeof window !== 'undefined'

/** 站点版第一次打开先放一个小团子示例人物，生日取这一刻；桌面版保持手动建档 */
function ensurePresetPerson() {
  if (!IS_WEB) return
  if (store.readJSON('preset-person.json')?.done) return
  const db = store.getPeople()
  if (!db.items.length) {
    const now = new Date()
    try {
      const person = {
        ...cleanPerson({
          name: '小团子',
          gender: 'female',
          relation: '自己',
          calendarType: 'solar',
          birth: { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), hour: now.getHours(), minute: now.getMinutes() },
          note: '预设示例人物，生日取首次打开这一刻；可在人物管理里修改或删除'
        }),
        id: crypto.randomUUID(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      }
      db.items.push(person)
      if (!db.defaultId) db.defaultId = person.id
      store.savePeople(db)
      const settings = store.getSettings()
      if (!settings.activePersonId) store.saveSettings({ ...settings, activePersonId: person.id })
    } catch {
      /* 万一建档失败也不该挡住首页 */
    }
  }
  store.writeJSON('preset-person.json', { done: true, at: new Date().toISOString() })
}

function personCacheKeys(kind, personId) {
  const prefix = store.safeName(personId)
  return store
    .listCache(kind)
    .filter(({ file }) => file.startsWith(prefix + '--') || file.startsWith(prefix + '.'))
    .map(({ file }) => file)
}

function invalidatePerson(personId, currentKey) {
  let n = 0
  for (const kind of ['daily', 'monthly']) {
    for (const file of personCacheKeys(kind, personId)) {
      const data = store.readJSON(`cache/${kind}/${file}`)
      if (data?.chartKey && data.chartKey !== currentKey && store.removeCacheFile(kind, file)) n++
    }
  }
  const analysis = store.readCache('analysis', personId)
  if (analysis && analysis.chartKey !== currentKey) {
    if (store.removeFile(`cache/analysis/${store.safeName(personId)}.json`)) n++
  }
  for (const file of personCacheKeys('synastry', personId)) {
    const data = store.readJSON(`cache/synastry/${file}`)
    if (data?.chartKey && !data.chartKey.includes(currentKey)) {
      if (store.removeCacheFile('synastry', file)) n++
    }
  }
  return n
}

function chartFromSpec(spec) {
  const settings = store.getSettings()
  if (spec?.personId) return { chart: service.chartOf(service.resolvePerson(spec.personId, settings), settings), saved: true }
  const person = cleanPerson(spec?.draft || {})
  return { chart: buildChart({ ...person, id: 'draft' }, service.chartOptions(settings)), saved: false }
}

export const routes = [
  {
    m: 'GET',
    p: '/health',
    h: () => ({ ok: true, dataDir: store.DATA_DIR, time: new Date().toISOString() })
  },
  {
    m: 'GET',
    p: '/bootstrap',
    h: () => {
      ensurePresetPerson()
      const settings = store.getSettings()
      const people = store.getPeople()
      const seeded = rag.ensureSeedDocs()
      return {
        settings,
        people: people.items,
        defaultPersonId: people.defaultId,
        activePersonId: settings.activePersonId || people.defaultId || people.items[0]?.id || null,
        providers: PROVIDERS,
        embedProviders: EMBED_PROVIDERS,
        aiReady: aiReady(settings),
        personaDefaults: DEFAULT_PERSONA,
        suggestedQuestions: SUGGESTED_QUESTIONS,
        disclaimer: DISCLAIMER,
        dataDir: store.DATA_DIR,
        seeded,
        today: today()
      }
    }
  },
  {
    m: 'PUT',
    p: '/settings',
    h: ({ body }) => {
      const saved = store.saveSettings({ ...store.getSettings(), ...body })
      return { settings: saved, aiReady: aiReady(saved) }
    }
  },
  {
    m: 'POST',
    p: '/ai/test',
    h: async ({ body }) => {
      const merged = body?.settings
        ? store.saveSettings({ ...store.getSettings(), ai: { ...store.getSettings().ai, ...body.settings.ai } })
        : store.getSettings()
      return await testConnection(merged)
    }
  },
  {
    m: 'GET',
    p: '/chart',
    h: ({ query }) => {
      const settings = store.getSettings()
      const person = service.resolvePerson(query.personId || 'active', settings)
      return service.chartOf(person, settings)
    }
  },
  {
    m: 'POST',
    p: '/chart/preview',
    h: ({ body }) => {
      const settings = store.getSettings()
      const person = cleanPerson(body || {})
      return buildChart({ ...person, id: body?.id || 'preview' }, service.chartOptions(settings))
    }
  },
  {
    m: 'POST',
    p: '/calendar/convert',
    h: ({ body }) => {
      const { mode, year, month, day } = body || {}
      if (mode === 'lunar-to-solar') return { mode, solar: lunarToSolar(Number(year), Number(month), Number(day)) }
      if (mode === 'solar-to-lunar') return { mode, lunar: solarToLunar(Number(year), Number(month), Number(day)) }
      throw fail('不支持的历法转换方式')
    }
  },
  {
    m: 'GET',
    p: '/almanac',
    h: ({ query }) => ({ ...dayInfo(query.date || today()), gz: ganZhiOfDate(query.date || today()) })
  },
  { m: 'GET', p: '/people', h: () => store.getPeople() },
  {
    m: 'POST',
    p: '/people',
    h: ({ body }) => {
      const db = store.getPeople()
      const person = { ...cleanPerson(body || {}), id: crypto.randomUUID(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      db.items.push(person)
      if (!db.defaultId) db.defaultId = person.id
      store.savePeople(db)
      const settings = store.getSettings()
      if (!settings.activePersonId) store.saveSettings({ ...settings, activePersonId: person.id })
      return { person, people: db.items, activePersonId: settings.activePersonId || person.id }
    }
  },
  {
    m: 'PUT',
    p: '/people/:id',
    h: ({ params, body }) => {
      const db = store.getPeople()
      const idx = db.items.findIndex((p) => p.id === params.id)
      if (idx < 0) throw fail('档案不存在', 404)
      const before = db.items[idx]
      const next = {
        ...cleanPerson({ ...before, ...body, birth: body?.birth || before.birth }, {}),
        id: before.id,
        createdAt: before.createdAt,
        updatedAt: new Date().toISOString()
      }
      db.items[idx] = next
      store.savePeople(db)
      const settings = store.getSettings()
      const keyNow = buildChart(next, service.chartOptions(settings)).chartKey
      return { person: next, people: db.items, invalidated: invalidatePerson(before.id, keyNow) }
    }
  },
  {
    m: 'DELETE',
    p: '/people/:id',
    h: ({ params }) => {
      const db = store.getPeople()
      const before = db.items.length
      db.items = db.items.filter((p) => p.id !== params.id)
      if (db.defaultId === params.id) db.defaultId = db.items[0]?.id || null
      store.savePeople(db)
      const settings = store.getSettings()
      if (settings.activePersonId === params.id) store.saveSettings({ ...settings, activePersonId: db.defaultId })
      let cleared = 0
      for (const kind of ['daily', 'monthly', 'synastry']) {
        for (const file of personCacheKeys(kind, params.id)) if (store.removeCacheFile(kind, file)) cleared++
      }
      if (store.removeFile(`cache/analysis/${store.safeName(params.id)}.json`)) cleared++
      return { removed: before - db.items.length, cleared, people: db.items }
    }
  },
  {
    m: 'POST',
    p: '/people/:id/default',
    h: ({ params }) => {
      const db = store.getPeople()
      if (!db.items.some((p) => p.id === params.id)) throw fail('档案不存在', 404)
      db.defaultId = params.id
      store.savePeople(db)
      store.saveSettings({ ...store.getSettings(), activePersonId: params.id })
      return { people: db.items, activePersonId: params.id }
    }
  },
  {
    m: 'POST',
    p: '/active',
    h: ({ body }) => {
      store.saveSettings({ ...store.getSettings(), activePersonId: body?.personId || null })
      return { activePersonId: body?.personId || null }
    }
  },
  {
    m: 'GET',
    p: '/fortune/daily',
    h: async ({ query }) => await service.dailyFortune(query.personId || 'active', query.date || today(), { refresh: query.refresh === '1' })
  },
  {
    m: 'GET',
    p: '/fun/daily',
    h: ({ query }) => service.dailyFun(query.personId || 'active', query.date || today())
  },
  {
    m: 'GET',
    p: '/tarot/spreads',
    h: ({ query }) => ({
      spreads: SPREADS,
      lens: LENSES,
      deckSize: DECK_SIZE,
      disclaimer: TAROT_DISCLAIMER,
      suggest: query.q ? suggestSpread(String(query.q)) : null
    })
  },
  { m: 'POST', p: '/tarot/seal', h: ({ body }) => service.sealTarot(body || {}) },
  {
    m: 'POST',
    p: '/tarot/reveal',
    h: ({ body }) => {
      if (!body?.key) throw fail('缺少参数 key')
      return service.revealTarot({ key: body.key, picks: body.picks })
    }
  },
  {
    m: 'GET',
    p: '/tarot/record',
    h: ({ query }) => {
      if (!query.key) throw fail('缺少参数 key')
      return service.tarotPeek(query.key)
    }
  },
  { m: 'GET', p: '/tarot/history', h: ({ query }) => ({ items: service.tarotHistory(query.personId) }) },
  {
    m: 'GET',
    p: '/tarot/verify',
    h: ({ query }) => {
      if (!query.key) throw fail('缺少参数 key')
      return service.tarotVerify(query.key)
    }
  },
  {
    m: 'GET',
    p: '/fortune/monthly',
    h: async ({ query }) => {
      const now = new Date()
      return await service.monthlyFortune(
        query.personId || 'active',
        Number(query.year || now.getFullYear()),
        Number(query.month || now.getMonth() + 1),
        { refresh: query.refresh === '1' }
      )
    }
  },
  {
    m: 'GET',
    p: '/analysis',
    h: ({ query }) => service.analysisCached(query.personId || store.getSettings().activePersonId)
  },
  {
    m: 'DELETE',
    p: '/analysis/:personId',
    h: ({ params }) => ({ ok: store.removeFile(`cache/analysis/${store.safeName(params.personId)}.json`) })
  },
  {
    m: 'POST',
    p: '/synastry/preview',
    h: ({ body }) => {
      const a = chartFromSpec(body?.a)
      const b = chartFromSpec(body?.b)
      const pack = (c) => ({
        name: c.chart.name,
        pillars: c.chart.pillars.map((x) => x.ganZhi).join(' '),
        dayMaster: c.chart.dayMaster.name,
        shengXiao: c.chart.shengXiao,
        saved: c.saved
      })
      return { a: pack(a), b: pack(b), synastry: synastry(a.chart, b.chart) }
    }
  },
  {
    m: 'GET',
    p: '/chat/history',
    h: ({ query }) => {
      const settings = store.getSettings()
      const id = query.personId || settings.activePersonId || 'anon'
      return { messages: settings.chat?.sessions?.[id] || [] }
    }
  },
  {
    m: 'PUT',
    p: '/chat/history',
    h: ({ body }) => {
      const settings = store.getSettings()
      const id = body?.personId || settings.activePersonId || 'anon'
      const sessions = { ...(settings.chat?.sessions || {}) }
      sessions[id] = (Array.isArray(body?.messages) ? body.messages : []).slice(-60)
      store.saveSettings({ ...settings, chat: { ...settings.chat, sessions } })
      return { ok: true, count: sessions[id].length }
    }
  },
  { m: 'GET', p: '/knowledge/status', h: () => ({ ...rag.indexStatus(), dir: store.knowledgeDir() }) },
  {
    m: 'POST',
    p: '/knowledge/index',
    h: ({ body }) => {
      rag.ensureSeedDocs()
      const job = rag.buildIndex({ useEmbedding: body?.useEmbedding !== false })
      return { jobId: job.id, stage: job.stage }
    }
  },
  {
    m: 'GET',
    p: '/knowledge/job/:id',
    h: ({ params }) => {
      const job = rag.jobState(params.id)
      if (!job) throw fail('任务不存在或已过期', 404)
      return { id: job.id, status: job.status, stage: job.stage, percent: job.percent, message: job.message, error: job.error, logs: job.logs.slice(-40) }
    }
  },
  {
    m: 'POST',
    p: '/knowledge/test',
    h: async ({ body }) => {
      const base = store.getSettings()
      const settings = store.saveSettings({ ...base, knowledge: { ...base.knowledge, embedding: body?.embedding || base.knowledge.embedding } })
      const started = Date.now()
      const r = await rag.search('五行生克制化', settings, 2)
      return { mode: r.mode, sample: r.hits[0] || null, latency: Date.now() - started, note: r.note || '' }
    }
  },
  {
    m: 'POST',
    p: '/knowledge/docs',
    h: ({ body }) => {
      const text = String(body?.text || '')
      if (text.trim().length < 20) throw fail('文本太短，至少 20 字')
      return rag.addDoc({ title: body?.title, text, source: body?.source })
    }
  },
  { m: 'DELETE', p: '/knowledge/docs/:id', h: ({ params }) => ({ ok: store.deleteKnowledgeDoc(params.id) }) },
  { m: 'POST', p: '/knowledge/search', h: async ({ body }) => await rag.search(String(body?.query || ''), store.getSettings(), Number(body?.topK || 4)) },
  {
    m: 'GET',
    p: '/knowledge/open-dir',
    h: () => {
      store.ensureDirs()
      rag.ensureSeedDocs()
      return { dir: store.openKnowledgeDir() }
    }
  },
  {
    m: 'GET',
    p: '/cache',
    h: () => {
      const items = []
      for (const kind of CACHE_KINDS) {
        for (const meta of store.listCacheMeta(kind)) {
          items.push({ kind, file: meta.file, personId: meta.personId || meta.file.split(/--|\./)[0], at: meta.savedAt || meta.generatedAt || meta.createdAt || meta.date || null })
        }
      }
      return { items }
    }
  },
  {
    m: 'DELETE',
    p: '/cache/:kind',
    h: ({ params }) => {
      const kind = CACHE_KINDS.includes(params.kind) ? params.kind : null
      if (!kind) throw fail('未知的缓存类型')
      return { kind, removed: store.clearCache(kind) }
    }
  },
  { m: 'GET', p: '/export', download: true, h: () => store.exportAll() },
  {
    m: 'POST',
    p: '/import',
    h: ({ body }) => {
      try {
        return store.importAll(body)
      } catch (e) {
        throw fail(e.message, 400)
      }
    }
  },
  {
    m: 'GET',
    p: '/synastry/cached',
    h: ({ query }) => {
      const { a, b } = query
      if (!a || !b) throw fail('缺少参数')
      const settings = store.getSettings()
      const chartA = service.chartOf(service.resolvePerson(a, settings), settings)
      const chartB = service.chartOf(service.resolvePerson(b, settings), settings)
      const key = [store.safeName(a), store.safeName(b)].sort().join('--')
      for (const { file, data } of store.listCache('synastry')) {
        if (!file.includes(key)) continue
        const expect = `${chartA.chartKey}--${chartB.chartKey}`
        const expectRev = `${chartB.chartKey}--${chartA.chartKey}`
        if (data?.data && (file.includes(expect) || file.includes(expectRev))) return { ...data.data, cached: true }
      }
      return null
    }
  }
]

/** 四路 AI 流：emit 只发 start/meta/delta，返回值即 done 载荷，帧格式由适配层负责 */
export const streams = {
  '/tarot/stream': async ({ body, emit, signal }) => {
    emit('start', { at: new Date().toISOString() })
    const record = await service.tarotGloss({ key: body?.key, signal, onDelta: (t) => emit('delta', { t }) })
    return record
  },
  '/analysis/stream': async ({ body, emit, signal }) => {
    emit('start', { at: new Date().toISOString() })
    const record = await service.analysisGenerate(body?.personId || 'active', { signal, onDelta: (t) => emit('delta', { t }) })
    return record
  },
  '/synastry/stream': async ({ body, emit, signal }) => {
    emit('start', { at: new Date().toISOString() })
    const record = await service.synastryGenerate(body?.a, body?.b, { refresh: !!body?.refresh, signal, onDelta: (t) => emit('delta', { t }) })
    return record
  },
  '/chat/stream': async ({ body, emit, signal }) => {
    await service.chatGenerate({
      personId: body?.personId,
      history: body?.history || [],
      question: String(body?.question || '').slice(0, 800),
      signal,
      onDelta: { meta: (m) => emit('meta', m), text: (t) => emit('delta', { t }) }
    })
    return { at: new Date().toISOString() }
  }
}

const segs = (p) => String(p || '').split('?')[0].split('/').filter(Boolean)

/** 与 Express 的 :param 语义一致 */
export function matchRoute(method, path) {
  const target = segs(path)
  for (const route of routes) {
    if (route.m !== method) continue
    const pattern = segs(route.p)
    if (pattern.length !== target.length) continue
    const params = {}
    let ok = true
    for (let i = 0; i < pattern.length; i++) {
      if (pattern[i].startsWith(':')) params[pattern[i].slice(1)] = decodeURIComponent(target[i])
      else if (pattern[i] !== target[i]) {
        ok = false
        break
      }
    }
    if (ok) return { route, params }
  }
  return null
}

export async function handle(method, path, { query = {}, body = null } = {}) {
  const found = matchRoute(method, path)
  if (!found) throw fail('接口不存在：' + method + ' ' + path, 404)
  return await found.route.h({ query, body, params: found.params })
}
