/**
 * 本地校验 AI 代理：不联网、不用真实密钥，只验入口、DeepSeek 转发与各种拒绝路径。
 * 运行：node dev/proxy-check.mjs
 */
import { handleProxy } from '../functions/proxy.ts'

const cases = []
let failed = 0

function check(name, ok, extra = '') {
  if (!ok) failed++
  cases.push(`${ok ? '通过' : '失败'}  ${name}${extra ? '  ' + extra : ''}`)
}

async function run(name, req, expectStatus, expectError) {
  const res = await handleProxy(req)
  const body = await res.json().catch(() => null)
  check(name, res.status === expectStatus && (!expectError || body?.error === expectError), `${res.status} ${body?.error || ''}`)
}

const post = (body) => new Request('http://x/functions/v1/app', { method: 'POST', body: JSON.stringify(body) })
const chat = (extra = {}) => ({ model: 'deepseek-chat', messages: [{ role: 'user', content: '你好' }], ...extra })

delete process.env.DEEPSEEK_API_KEY
delete process.env.AI_API_KEY

await run('OPTIONS 预检', new Request('http://x/functions/v1/app', { method: 'OPTIONS' }), 204)
await run('GET 拒绝', new Request('http://x/functions/v1/app'), 405, 'method_not_allowed')
await run('坏 JSON', new Request('http://x/functions/v1/app', { method: 'POST', body: '{oops' }), 400, 'bad_json')
await run('模型不在白名单', post({ model: 'gpt-4o', messages: [{ role: 'user', content: 'hi' }] }), 400, 'model_not_allowed')
await run('缺 messages', post({ model: 'deepseek-chat' }), 400, 'bad_messages')
await run('未配置密钥', post(chat({ stream: true })), 503, 'service_not_configured')
await run('超大请求体', new Request('http://x/functions/v1/app', { method: 'POST', body: 'x'.repeat(70 * 1024) }), 413, 'body_too_large')

process.env.DEEPSEEK_API_KEY = 'stub-only'
const realFetch = globalThis.fetch
const completion = { choices: [{ index: 0, message: { role: 'assistant', content: '收到' }, finish_reason: 'stop' }], usage: { total_tokens: 12 } }
const SSE = 'data: {"choices":[{"delta":{"content":"收"}}]}\n\ndata: {"choices":[{"delta":{"content":"到"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'

let sent = null
globalThis.fetch = async (url, init) => {
  sent = { url: String(url), headers: init?.headers, body: JSON.parse(String(init?.body || '{}')) }
  return new Response(JSON.stringify(completion), { status: 200, headers: { 'content-type': 'application/json' } })
}
{
  const res = await handleProxy(post(chat({ stream: false, max_tokens: 60, response_format: { type: 'json_object' } })))
  const body = await res.json()
  check('非流式调用返回 DeepSeek 结果', res.status === 200 && body?.choices?.[0]?.message?.content === '收到', body?.choices?.[0]?.message?.content || '')
  check('转发官方地址与 DEEPSEEK_API_KEY', sent?.url === 'https://api.deepseek.com/v1/chat/completions' && sent?.headers?.authorization === 'Bearer stub-only', sent?.url || '')
  check('非流式参数与 JSON 模式正确', sent?.body?.stream === false && sent?.body?.response_format?.type === 'json_object' && sent?.body?.max_tokens === 512, JSON.stringify({ stream: sent?.body?.stream, rf: sent?.body?.response_format, mt: sent?.body?.max_tokens }))
}

globalThis.fetch = async () => new Response(SSE, { status: 200, headers: { 'content-type': 'text/event-stream' } })
{
  const res = await handleProxy(post(chat({ stream: true })))
  const text = await res.text()
  check('流式调用原样透传', res.status === 200 && (res.headers.get('content-type') || '').includes('event-stream') && text.includes('data:') && text.includes('收'), res.headers.get('content-type') || '')
}

globalThis.fetch = async () => new Response('{"error":"bad"}', { status: 400 })
await run('上游拒绝映射 502', post(chat()), 502, 'upstream_error')

globalThis.fetch = async () => new Response('{"choices":[]}', { status: 200 })
await run('上游空结果映射 502', post(chat()), 502, 'invalid_upstream_response')

delete process.env.DEEPSEEK_API_KEY
process.env.AI_API_KEY = 'legacy-stub'
globalThis.fetch = async (_url, init) => {
  sent = { headers: init?.headers }
  return new Response(JSON.stringify(completion), { status: 200 })
}
{
  const res = await handleProxy(post(chat()))
  check('兼容现有 AI_API_KEY', res.status === 200 && sent?.headers?.authorization === 'Bearer legacy-stub', sent?.headers?.authorization || '')
}

globalThis.fetch = realFetch
delete process.env.DEEPSEEK_API_KEY
delete process.env.AI_API_KEY

console.log(cases.join('\n'))
console.log(`\n共 ${cases.length} 例，失败 ${failed} 例`)
process.exit(failed ? 1 : 0)
