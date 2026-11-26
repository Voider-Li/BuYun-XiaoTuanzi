/**
 * 浏览器端本地引擎：直接调用 handlers，不走 HTTP。
 * 站点构建时，Vite 会把 server/handlers.js 及其依赖打包进前端 bundle。
 */
import { routes, streams, handle } from '../../server/handlers.js'

export interface SseHandlers {
  onStart?: (d: any) => void
  onDelta?: (t: string) => void
  onMeta?: (d: any) => void
  onDone?: (d: any) => void
  onError?: (e: { message: string; kind?: string }) => void
}

export async function localHandle(method: string, path: string, opts: { query?: Record<string, any>; body?: any } = {}) {
  return await handle(method, path, { query: opts.query || {}, body: opts.body || {} })
}

export async function localStream(path: string, body: any, handlers: SseHandlers, signal?: AbortSignal) {
  const fn = streams[path]
  if (!fn) throw new Error('unknown stream: ' + path)
  const emit = (event: string, data: any) => {
    if (event === 'start') handlers.onStart?.(data)
    else if (event === 'meta') handlers.onMeta?.(data)
    else if (event === 'delta') handlers.onDelta?.(data.t ?? '')
    else if (event === 'error') handlers.onError?.(data)
  }
  const ac = new AbortController()
  signal?.addEventListener('abort', () => ac.abort())
  try {
    const done = await fn({ body, emit, signal: ac.signal })
    handlers.onDone?.(done)
  } catch (e: any) {
    if (e.name !== 'AbortError') handlers.onError?.({ message: e.message, kind: e.kind || null })
  }
}

export async function localDownload(path: string) {
  const data = await handle('GET', path)
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `buyun-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}
