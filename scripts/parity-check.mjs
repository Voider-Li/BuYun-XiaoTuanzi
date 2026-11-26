/**
 * 两端对照：同一组用例分别走 Express HTTP 与直接调用 handlers.handle()，
 * 归一化掉时间戳后逐项比对。用于证明「路由处理体抽成 handler」这次改造没有改变行为。
 *
 * 用法：先 BUYUN_DATA_DIR=... node server/index.js，再 node scripts/parity-check.mjs [端口]
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PORT = Number(process.argv[2] || process.env.BUYUN_PORT || 5178)
const B = `http://127.0.0.1:${PORT}/api`
const handle = (await import('../server/handlers.js')).handle

const PERSON = {
  name: '对照甲',
  gender: 'female',
  relation: '联调',
  calendarType: 'solar',
  leapMonth: false,
  birth: { year: 1992, month: 8, day: 14, hour: 6, minute: 20 },
  birthPlace: '杭州',
  longitude: 120.16,
  note: ''
}

let personId = null
let tarotKey = null

const CASES = [
  ['GET', '/health'],
  ['GET', '/bootstrap'],
  ['GET', '/almanac?date=2026-11-19'],
  ['POST', '/calendar/convert', null, { mode: 'solar-to-lunar', year: 1992, month: 8, day: 14 }],
  ['POST', '/chart/preview', null, PERSON],
  ['GET', '/people'],
  ['POST', '/people', (d) => (personId = d.person.id), PERSON],
  ['GET', () => `/chart?personId=${personId}`],
  ['POST', '/active', null, { personId: () => personId }],
  ['GET', () => `/fortune/daily?personId=${personId}&date=2026-11-19`],
  ['GET', () => `/fun/daily?personId=${personId}&date=2026-11-19`],
  ['GET', () => `/fortune/monthly?personId=${personId}&year=2026&month=11`],
  ['GET', '/tarot/spreads', null, undefined, 'q=感情'],
  ['POST', '/tarot/seal', (d) => (tarotKey = d.key), () => ({ personId, question: '这次改造会不会顺利', spreadKey: 'three', reversals: true, date: '2026-11-19' }), null, 'shape'],
  ['POST', '/tarot/reveal', null, () => ({ key: tarotKey, picks: [0, 4, 12] }), null, 'keys'],
  ['GET', () => `/tarot/record?key=${encodeURIComponent(tarotKey)}`, null, null, null, 'keys'],
  ['GET', () => `/tarot/verify?key=${encodeURIComponent(tarotKey)}`, (d) => verifyMatches.push(d.match), null, null, 'shape'],
  ['GET', () => `/tarot/history?personId=${personId}`, null, null, null, 'shape'],
  ['PUT', '/chat/history', null, () => ({ personId, messages: [{ role: 'user', content: '测试一问' }, { role: 'assistant', content: '测试一答' }] })],
  ['GET', () => `/chat/history?personId=${personId}`],
  ['GET', '/knowledge/status'],
  ['POST', '/knowledge/search', null, { query: '身强喜克', topK: 3 }],
  ['GET', '/cache'],
  ['POST', '/synastry/preview', null, () => ({ a: { personId }, b: { draft: PERSON } })],
  ['GET', () => `/synastry/cached?a=${personId}&b=${personId}`],
  ['PUT', '/settings', (d) => (lastSettings = d.settings), (s) => ({ ui: { ...(s?.ui || {}), theme: 'light' } })],
  ['GET', '/export', null, null, null, 'keys'],
  ['POST', '/import', null, () => ({ app: '卜云', version: 1, people: { version: 1, items: [{ ...PERSON, id: 'imported-1', createdAt: 'x', updatedAt: 'x' }], defaultId: 'imported-1' }, daily: [], tarot: [] })],
  ['DELETE', () => `/people/${personId}`]
]

const VOLATILE = new Set(['at', 'createdAt', 'updatedAt', 'savedAt', 'generatedAt', 'time', 'builtAt', 'dataDir', 'dir', 'exportedAt', 'id', 'key', 'seed', 'entropy', 'file', 'jobId', 'message', 'hints'])

function normalize(value, depth = 0) {
  if (Array.isArray(value)) return value.map((v) => normalize(v, depth + 1))
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value).sort()) {
      if (VOLATILE.has(k)) continue
      out[k.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, ':uuid')] = normalize(v, depth + 1)
    }
    return out
  }
  if (typeof value === 'string') {
    return value
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, ':uuid')
      .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z?/g, ':ts')
      .slice(0, 4000)
  }
  return value
}

async function runHttp([method, pathFn, capture, bodyFn, extraQuery]) {
  const p = typeof pathFn === 'function' ? pathFn() : pathFn
  const url = B + p + (extraQuery ? (p.includes('?') ? '&' : '?') + extraQuery : '')
  let body = typeof bodyFn === 'function' ? bodyFn(lastSettings) : bodyFn
  if (body && typeof body === 'object') body = JSON.parse(JSON.stringify(body, (k, v) => (typeof v === 'function' ? v() : v)))
  const res = await fetch(url, {
    method,
    headers: body === undefined || body === null ? {} : { 'content-type': 'application/json' },
    body: body === undefined || body === null ? undefined : JSON.stringify(body)
  })
  const data = await res.json().catch(() => null)
  if (res.status >= 400) throw Object.assign(new Error(`${res.status} ${data?.error || ''}`), { data })
  if (method === 'PUT' && p === '/settings') lastSettings = data?.settings
  if (capture) capture(data)
  return data
}

async function runLocal([method, pathFn, capture, bodyFn, extraQuery]) {
  const raw = typeof pathFn === 'function' ? pathFn() : pathFn
  const [pathname, search] = raw.split('?')
  const query = Object.fromEntries(new URLSearchParams(search || ''))
  if (extraQuery) Object.assign(query, Object.fromEntries(new URLSearchParams(extraQuery)))
  let body = typeof bodyFn === 'function' ? bodyFn(lastSettings) : bodyFn
  if (body && typeof body === 'object') body = JSON.parse(JSON.stringify(body, (k, v) => (typeof v === 'function' ? v() : v)))
  const data = await handle(method, pathname, { query, body })
  if (method === 'PUT' && pathname === '/settings') lastSettings = data?.settings
  if (capture) capture(data)
  return data
}

let lastSettings = null

function resetDir() {
  const dir = process.env.BUYUN_DATA_DIR
  if (!dir || !dir.includes('parity')) {
    console.error('必须指定 BUYUN_DATA_DIR 指向一次性目录，避免动到真实数据')
    process.exit(2)
  }
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
}

const results = []
let mismatches = 0
const verifyMatches = []

resetDir()
const httpOut = []
for (const c of CASES) {
  const label = `${c[0]} ${typeof c[1] === 'function' ? c[1]() : c[1]}`
  try {
    httpOut.push({ label, data: await runHttp(c) })
  } catch (e) {
    httpOut.push({ label, error: e.message })
  }
}

resetDir()
personId = null
tarotKey = null
lastSettings = null
const localOut = []
for (const c of CASES) {
  const label = `${c[0]} ${typeof c[1] === 'function' ? c[1]() : c[1]}`
  try {
    localOut.push({ label, data: await runLocal(c) })
  } catch (e) {
    localOut.push({ label, error: e.message })
  }
}

const width = Math.max(...httpOut.map((x) => x.label.length))
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

for (let i = 0; i < httpOut.length; i++) {
  const a = httpOut[i]
  const b = localOut[i]
  const mode = CASES[i][5] || 'exact'
  const pack = (x) => (x.error ? 'ERR:' + x.error : mode === 'shape' ? shape(normalize(x.data)) : mode === 'keys' ? keySet(normalize(x.data)) : normalize(x.data))
  const ja = JSON.stringify(pack(a))
  const jb = JSON.stringify(pack(b))
  const same = ja === jb
  if (!same) mismatches++
  const bytes = a.data ? String(JSON.stringify(a.data)).length : 0
  results.push(`${same ? '一致' : '不一致'}${mode === 'shape' ? '(构)' : mode === 'keys' ? '(键)' : '    '}  ${a.label.padEnd(width)}  ${String(bytes).padStart(6)}B${b.error ? '  ← ' + b.error : ''}`)
  if (!same) {
    const fa = flatten(pack(a) || {}), fb = flatten(pack(b) || {})
    const diffs = []
    for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
      if (JSON.stringify(fa[k]) !== JSON.stringify(fb[k])) diffs.push(`${k}: HTTP=${short(fa[k])} | 本地=${short(fb[k])}`)
    }
    results.push('   ↳ ' + (diffs.slice(0, 6).join('  ') || '结构差异'))
  }
}

function shape(v) {
  if (Array.isArray(v)) return v.map(shape)
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])]))
  return typeof v
}

/** 只看字段集合与是否出现过某类元素：用于每次抽牌都会改变返回内容的用例 */
function keySet(v) {
  if (Array.isArray(v)) {
    const union = new Set()
    for (const x of v) union.add(JSON.stringify(keySet(x)))
    return [...union].sort()
  }
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, keySet(v[k])]))
  return typeof v
}

function flatten(obj, prefix = '', out = {}) {
  const key = prefix.replace(UUID_RE, ':uuid')
  if (obj === null || typeof obj !== 'object') {
    out[key || '$'] = obj
    return out
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => flatten(v, `${key}[${i}]`, out))
    if (!obj.length) out[key + '[]'] = null
    return out
  }
  for (const [k, v] of Object.entries(obj)) flatten(v, key ? `${key}.${k.replace(UUID_RE, ':uuid')}` : k, out)
  return out
}
function short(v) {
  const s = typeof v === 'string' ? v : JSON.stringify(v)
  return String(s).slice(0, 60)
}

console.log(results.join('\n'))
console.log(`\n对照 ${httpOut.length} 例：一致 ${httpOut.length - mismatches}，不一致 ${mismatches}`)
console.log(`塔罗复核 match 字段：HTTP=${verifyMatches[0]} / 本地引擎=${verifyMatches[1]}`)
console.log('临时目录:', process.env.BUYUN_DATA_DIR, '| 实际数据目录未参与本次对照')
if (fs.existsSync(path.join(os.homedir(), '卜云'))) console.log('（提示：真实 ~/卜云 全程未被读写）')
process.exit(mismatches ? 1 : 0)
