/**
 * 存储后端 · 浏览器版：与 store.backend.js 同名同签名的实现，
 * 由站点构建（vite.config.web.ts）通过别名替换 Node 版。
 * 数据只落在此浏览器的 localStorage，不经任何服务端。
 * localStorage 不可用（无痕模式、被内嵌浏览器禁用）时退回内存，仅本次打开有效。
 */
const PREFIX = 'buyun:'

let lsChecked = false
let ls = null

function storage() {
  if (lsChecked) return ls
  lsChecked = true
  try {
    const s = globalThis.localStorage
    const probe = PREFIX + '__probe__'
    s.setItem(probe, '1')
    s.removeItem(probe)
    ls = s
  } catch {
    ls = null
  }
  return ls
}

const mem = new Map()

export const DATA_DIR = '本浏览器 localStorage（被禁用时仅本次有效）'

export function absOf(rel) {
  return PREFIX + rel
}

export function ensureDir() {
  /* localStorage 没有目录概念 */
}

export function readText(rel) {
  const key = PREFIX + rel
  const s = storage()
  if (!s) return mem.has(key) ? mem.get(key) : null
  try {
    return s.getItem(key)
  } catch {
    return null
  }
}

export function writeText(rel, text) {
  const key = PREFIX + rel
  const s = storage()
  if (!s) {
    mem.set(key, text)
    return key
  }
  try {
    s.setItem(key, text)
  } catch (e) {
    if (e && (e.name === 'QuotaExceededError' || e.code === 22)) {
      throw Object.assign(new Error('浏览器本地存储空间不足，请在设置里清理缓存后重试'), { status: 507 })
    }
    mem.set(key, text)
  }
  return key
}

export function removeFile(rel) {
  const key = PREFIX + rel
  const s = storage()
  if (!s) return mem.delete(key)
  try {
    if (s.getItem(key) === null) return mem.delete(key)
    s.removeItem(key)
    return true
  } catch {
    return mem.delete(key)
  }
}

/** 前缀下匹配后缀的「文件名」（去掉目录段），与 Node 版返回结构一致 */
export function listNames(relDir, ext = '.json') {
  const head = PREFIX + relDir + '/'
  const out = new Set()
  const s = storage()
  if (s) {
    try {
      for (let i = 0; i < s.length; i++) {
        const key = s.key(i)
        if (!key || !key.startsWith(head)) continue
        const name = key.slice(head.length)
        if (name && !name.includes('/') && name.endsWith(ext)) out.add(name)
      }
    } catch {
      /* 读取枚举失败时仍有内存层兜底 */
    }
  }
  for (const key of mem.keys()) {
    if (!key.startsWith(head)) continue
    const name = key.slice(head.length)
    if (name && !name.includes('/') && name.endsWith(ext)) out.add(name)
  }
  return [...out]
}

export function openDir() {
  throw Object.assign(
    new Error('站点版的数据存在你自己的浏览器里，没有本地目录可打开。要留档请用设置里的「导出全部数据」。'),
    { status: 415 }
  )
}