/**
 * Express 适配层：本地版（npm start / npm run dev）走这里。
 * 所有业务逻辑在 handlers.js，站点版用同一份 handler，只是不走 HTTP。
 */
import express from 'express'
import { routes, streams, today } from './handlers.js'
import { AiError } from './lib/ai.js'

export const router = express.Router()

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => fail(res, e))

function fail(res, e) {
  if (res.headersSent) return res.end()
  const status = e.status || (e instanceof AiError ? 424 : 500)
  res.status(status).json({ error: e.message || '未知错误', kind: e.kind || null, detail: e.detail || null })
}

function sse(res) {
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
    'x-accel-buffering': 'no'
  })
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  const ping = setInterval(() => res.write(': ping\n\n'), 15000)
  res.on('close', () => clearInterval(ping))
  return send
}

for (const r of routes) {
  const method = r.m.toLowerCase()
  router[method](r.p, wrap(async (req, res) => {
    const data = await r.h({ query: req.query, body: req.body, params: req.params })
    if (r.download) {
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.setHeader('content-disposition', `attachment; filename="buyun-backup-${today()}.json"`)
      res.send(JSON.stringify(data, null, 2))
      return
    }
    res.json(data ?? null)
  }))
}

for (const [path, fn] of Object.entries(streams)) {
  router.post(path, wrap(async (req, res) => {
    const send = sse(res)
    const ac = new AbortController()
    res.on('close', () => ac.abort())
    try {
      send('done', await fn({ body: req.body, emit: send, signal: ac.signal }))
    } catch (e) {
      if (e.name !== 'AbortError') send('error', { message: e.message, kind: e.kind || null })
    }
    res.end()
  }))
}
