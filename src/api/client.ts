import type { SseHandlers as LocalSseHandlers } from '../engine/local-api'

const IS_LOCAL = import.meta.env.VITE_ENGINE === 'local'

export const BASE = IS_LOCAL ? '' : '/api'

async function j(res: Response) {
  const text = await res.text()
  let data: any = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { raw: text }
  }
  if (!res.ok) {
    const err: any = new Error(data?.error || `请求失败（${res.status}）`)
    err.kind = data?.kind
    err.detail = data?.detail
    err.status = res.status
    throw err
  }
  return data
}

function splitPath(path: string) {
  const idx = path.indexOf('?')
  if (idx < 0) return { pathname: path, query: {} as Record<string, string> }
  return { pathname: path.slice(0, idx), query: Object.fromEntries(new URLSearchParams(path.slice(idx + 1))) }
}

export async function api(path: string, options: RequestInit = {}) {
  if (IS_LOCAL) {
    const { localHandle } = await import('../engine/local-api')
    const method = (options.method || 'GET').toUpperCase()
    const { pathname, query } = splitPath(path)
    let body: any = undefined
    if (options.body !== undefined && options.body !== null) {
      try { body = JSON.parse(options.body as string) } catch { body = options.body }
    }
    return await localHandle(method, pathname, { query, body })
  }
  const headers: any = { ...(options.headers || {}) }
  if (options.body && !headers['content-type']) headers['content-type'] = 'application/json'
  return fetch(BASE + path, { ...options, headers }).then(j)
}

export const http = {
  get: (p: string) => api(p),
  post: (p: string, body?: any) => api(p, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: (p: string, body?: any) => api(p, { method: 'PUT', body: JSON.stringify(body) }),
  del: (p: string) => api(p, { method: 'DELETE' })
}

export interface SseHandlers {
  onStart?: (d: any) => void
  onDelta?: (t: string) => void
  onMeta?: (d: any) => void
  onDone?: (d: any) => void
  onError?: (e: { message: string; kind?: string }) => void
}

export async function sse(path: string, body: any, handlers: SseHandlers, signal?: AbortSignal) {
  if (IS_LOCAL) {
    const { localStream } = await import('../engine/local-api')
    return await localStream(path, body, handlers as LocalSseHandlers, signal)
  }
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
    body: JSON.stringify(body || {}),
    signal
  })
  if (!res.ok || !res.body) {
    let msg = `请求失败（${res.status}）`
    try {
      const data = await res.json()
      msg = data?.error || msg
    } catch {
      /* 保留默认信息 */
    }
    handlers.onError?.({ message: msg })
    return
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buf = ''
  let currentEvent = 'message'
  const dispatch = (event: string, payload: string) => {
    let data: any = {}
    try {
      data = JSON.parse(payload)
    } catch {
      data = { text: payload }
    }
    if (event === 'delta') handlers.onDelta?.(data.t ?? '')
    else if (event === 'meta') handlers.onMeta?.(data)
    else if (event === 'start') handlers.onStart?.(data)
    else if (event === 'error') handlers.onError?.(data)
    else if (event === 'done') handlers.onDone?.(data)
  }
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let idx
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).replace(/\r$/, '')
      buf = buf.slice(idx + 1)
      if (line.startsWith('event:')) currentEvent = line.slice(6).trim()
      else if (line.startsWith('data:')) dispatch(currentEvent, line.slice(5).trim())
    }
  }
}

export async function downloadBackup() {
  if (IS_LOCAL) {
    const { localDownload } = await import('../engine/local-api')
    return await localDownload('/export')
  }
  const a = document.createElement('a')
  a.href = BASE + '/export'
  a.download = `buyun-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
}
