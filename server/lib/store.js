/**
 * 数据层：所有人格档案、设置、缓存、知识文档都经这里读写。
 * 具体落到哪由 store.backend.js 决定（Node 版写 ~/卜云，站点版写 localStorage），
 * 本文件只做业务映射，不出现任何平台 API。
 */
import * as backend from './store.backend.js'
import { DEFAULT_PERSONA } from './prompts.js'

export const DATA_DIR = backend.DATA_DIR

const CACHE_KINDS = ['daily', 'analysis', 'synastry', 'monthly', 'tarot']

const SUBDIRS = [
  'cache/daily',
  'cache/analysis',
  'cache/synastry',
  'cache/monthly',
  'cache/tarot',
  'knowledge/docs',
  'knowledge'
]

export function ensureDirs() {
  for (const s of SUBDIRS) backend.ensureDir(s)
}

export function p(...parts) {
  return backend.absOf(parts.join('/'))
}

export function safeName(s) {
  return String(s).replace(/[^\w.\-一-龥]/g, '_').slice(0, 120)
}

export function readJSON(rel, fallback = null) {
  const raw = backend.readText(rel)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function writeJSON(rel, data) {
  return backend.writeText(rel, JSON.stringify(data, null, 2))
}

export function removeFile(rel) {
  return backend.removeFile(rel)
}

/** 目录下的相对路径列表，可直接喂给 readJSON */
export function listFiles(dir, ext = '.json') {
  return backend.listNames(dir, ext).map((name) => `${dir}/${name}`)
}

const DEFAULT_SETTINGS = {
  version: 1,
  ui: { theme: 'dark', fontScale: 1, analysisFontScale: 1, ziShiSect: 2, centralMeridian: 120, star: 80, motion: 1 },
  ai: { provider: 'deepseek', baseURL: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat', temperature: 0.7, maxTokens: 2400 },
  persona: { ...DEFAULT_PERSONA },
  knowledge: {
    enabled: true,
    topK: 4,
    embedding: { provider: 'siliconflow', baseURL: '', apiKey: '', model: '' }
  },
  chat: { sessions: {} },
  activePersonId: null
}

export function mergeDefaults(saved, defaults) {
  const out = Array.isArray(defaults) ? [...defaults] : { ...defaults }
  if (!saved || typeof saved !== 'object') return out
  for (const [k, v] of Object.entries(saved)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && defaults[k] && typeof defaults[k] === 'object' && !Array.isArray(defaults[k])) {
      out[k] = mergeDefaults(v, defaults[k])
    } else if (v !== undefined) {
      out[k] = v
    }
  }
  return out
}

function migrateSettings(settings) {
  if (settings?.ai?.provider !== 'openference') return settings
  return {
    ...settings,
    ai: { ...settings.ai, provider: 'deepseek', baseURL: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat' }
  }
}

export function getSettings() {
  const saved = readJSON('settings.json')
  const withDefaults = mergeDefaults(saved, DEFAULT_SETTINGS)
  const merged = migrateSettings(withDefaults)
  if (!saved || merged !== withDefaults) writeJSON('settings.json', merged)
  return merged
}

export function saveSettings(next) {
  const merged = migrateSettings(mergeDefaults(next, DEFAULT_SETTINGS))
  writeJSON('settings.json', merged)
  return merged
}

export function getPeople() {
  return readJSON('people.json', { version: 1, items: [], defaultId: null })
}

export function savePeople(data) {
  writeJSON('people.json', data)
  return data
}

const cachePath = (kind, key) => `cache/${kind}/${safeName(key)}.json`

export function readCache(kind, key) {
  return readJSON(cachePath(kind, key))
}

export function writeCache(kind, key, data) {
  return writeJSON(cachePath(kind, key), data)
}

/** 某一类缓存的全部文件：file 为文件名，data 为解析结果（坏文件为 null） */
export function listCache(kind) {
  return listFiles(`cache/${kind}`).map((rel) => ({ file: rel.slice(rel.lastIndexOf('/') + 1), data: readJSON(rel) }))
}

export function removeCacheFile(kind, file) {
  return backend.removeFile(`cache/${kind}/${file}`)
}

export function clearCache(kind) {
  let n = 0
  for (const { file } of listCache(kind)) if (removeCacheFile(kind, file)) n++
  return n
}

export function listCacheMeta(kind) {
  return listCache(kind).map(({ file, data }) => ({ file, ...(data || {}) }))
}

export function knowledgeDir() {
  return p('knowledge')
}

/** 在系统文件管理器里打开典籍目录；站点版由后端抛「不支持」 */
export function openKnowledgeDir() {
  return backend.openDir('knowledge')
}

export function listKnowledgeDocs() {
  return listFiles('knowledge/docs')
    .map((rel) => readJSON(rel))
    .filter(Boolean)
    .map((d) => ({ id: d.id, title: d.title, builtin: !!d.builtin, chars: (d.text || '').length, source: d.source || '', updatedAt: d.updatedAt }))
}

export function readKnowledgeDoc(id) {
  return readJSON(`knowledge/docs/${safeName(id)}.json`)
}

export function writeKnowledgeDoc(doc) {
  writeJSON(`knowledge/docs/${safeName(doc.id)}.json`, doc)
  return doc
}

export function deleteKnowledgeDoc(id) {
  return removeFile(`knowledge/docs/${safeName(id)}.json`)
}

export function exportAll() {
  return {
    app: '卜云',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: getSettings(),
    people: getPeople(),
    daily: listCacheMeta('daily'),
    analysis: listCacheMeta('analysis'),
    synastry: listCacheMeta('synastry'),
    monthly: listCacheMeta('monthly'),
    tarot: listCacheMeta('tarot'),
    knowledge: listFiles('knowledge/docs').map((rel) => readJSON(rel)).filter(Boolean)
  }
}

export function importAll(bundle) {
  if (!bundle || bundle.app !== '卜云') throw new Error('不是卜云导出的数据文件')
  const report = { people: 0, settings: false, cache: 0, knowledge: 0 }
  if (bundle.settings) {
    saveSettings(bundle.settings)
    report.settings = true
  }
  if (bundle.people?.items) {
    savePeople(bundle.people)
    report.people = bundle.people.items.length
  }
  for (const kind of CACHE_KINDS) {
    for (const item of bundle[kind] || []) {
      if (!item?.file) continue
      const data = { ...item }
      delete data.file
      writeJSON(`cache/${kind}/${item.file}`, data)
      report.cache++
    }
  }
  for (const doc of bundle.knowledge || []) {
    if (!doc?.id) continue
    writeKnowledgeDoc(doc)
    report.knowledge++
  }
  return report
}

export { DEFAULT_SETTINGS, CACHE_KINDS }
