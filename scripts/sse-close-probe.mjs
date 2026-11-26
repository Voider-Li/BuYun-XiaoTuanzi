/**
 * 最小复现：POST + SSE，观察 res.on('close') 是否在客户端仍在线时提前触发。
 * 用法：node scripts/sse-close-probe.mjs
 */
import express from 'express'

const app = express()
app.use(express.json())
const events = []

app.post('/sse', (req, res) => {
  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
    'x-accel-buffering': 'no'
  })
  const id = ++counter
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  const ac = new AbortController()
  res.on('close', () => {
    events.push(`#${id} close wEnded=${res.writableEnded} wFinished=${res.writableFinished} destroyed=${res.destroyed} reqAborted=${req.aborted} socketDestroyed=${res.socket?.destroyed} t=${Date.now() - start}ms`)
    ac.abort()
  })
  let n = 0
  const tick = setInterval(() => {
    n++
    send('delta', { t: 'x'.repeat(30) })
    if (n >= 6) {
      clearInterval(tick)
      setTimeout(() => {
        send('done', { ok: true })
        res.end()
        events.push(`#${id} ended normally`)
      }, 50)
    }
  }, 50)
})

let counter = 0
const start = Date.now()
const srv = app.listen(5599, '127.0.0.1', async () => {
  for (const mode of ['read-all', 'abort-early']) {
    counter = 0
    events.length = 0
    const t0 = Date.now()
    const ac = new AbortController()
    const r = await fetch('http://127.0.0.1:5599/sse', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
      signal: ac.signal
    })
    if (mode === 'read-all') {
      const text = await r.text()
      console.log(mode, 'chars=', text.length, 'ms=', Date.now() - t0)
    } else {
      const reader = r.body.getReader()
      await reader.read()
      ac.abort()
      await new Promise((r2) => setTimeout(r2, 200))
      console.log(mode, 'aborted by client')
    }
    await new Promise((r2) => setTimeout(r2, 300))
    console.log(events.join('\n'))
  }
  srv.close()
})
