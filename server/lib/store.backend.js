/**
 * 存储后端 · Node 版：读写 ~/卜云 下的 JSON 文件。
 * 站点构建会用 Vite 别名把本文件换成 web/store.backend.js，
 * 因此这里只允许出现 fs/path/os，业务逻辑一律留在 store.js。
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFile } from 'node:child_process'

export const DATA_DIR = process.env.BUYUN_DATA_DIR || path.join(os.homedir(), '卜云')

/** 相对路径 → 绝对路径，仅用于展示和跨端拼接 */
export function absOf(rel) {
  return path.join(DATA_DIR, rel)
}

export function ensureDir(relDir) {
  fs.mkdirSync(path.join(DATA_DIR, relDir), { recursive: true })
}

export function readText(rel) {
  try {
    return fs.readFileSync(path.join(DATA_DIR, rel), 'utf8')
  } catch {
    return null
  }
}

export function writeText(rel, text) {
  const abs = path.join(DATA_DIR, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  const tmp = abs + '.tmp'
  fs.writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 })
  fs.renameSync(tmp, abs)
  return abs
}

export function removeFile(rel) {
  try {
    fs.unlinkSync(path.join(DATA_DIR, rel))
    return true
  } catch {
    return false
  }
}

/** 目录下匹配后缀的文件名（不含路径） */
export function listNames(relDir, ext = '.json') {
  try {
    return fs.readdirSync(path.join(DATA_DIR, relDir)).filter((f) => f.endsWith(ext))
  } catch {
    return []
  }
}

const OPENER = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open'

export function openDir(relDir) {
  const abs = path.join(DATA_DIR, relDir)
  execFile(OPENER, [abs], () => {})
  return abs
}
