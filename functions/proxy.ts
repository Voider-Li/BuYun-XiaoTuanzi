/**
 * 站点 AI 代理：把浏览器请求转发到 DeepSeek 官方，密钥只存在于服务端 Secret。
 * 只放行白名单模型与有限参数，任何错误都不回传上游原文，避免泄露密钥或内部细节。
 */

const UPSTREAM = 'https://api.deepseek.com/v1/chat/completions'
const ALLOWED_MODELS = new Set(['deepseek-chat', 'deepseek-reasoner'])
const MAX_BODY = 64 * 1024
const MAX_TOKENS_CAP = 3200
const MIN_TOKENS = 512
const UPSTREAM_TIMEOUT_MS = 60000

function envGet(name: string): string | undefined {
  const deno = (globalThis as any).Deno
  if (deno?.env?.get) return deno.env.get(name)
  // 仅用于本地校验脚本
  return (globalThis as any).process?.env?.[name]
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  })

function clip(value: unknown, max: number): string {
  return String(value ?? '').slice(0, max)
}

export async function handleProxy(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
        'access-control-max-age': '86400'
      }
    })
  }
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' })

  let body: any
  try {
    const text = await req.text()
    if (text.length > MAX_BODY) return json(413, { error: 'body_too_large' })
    body = JSON.parse(text)
  } catch {
    return json(400, { error: 'bad_json' })
  }

  const model = clip(body?.model, 80)
  if (!ALLOWED_MODELS.has(model)) return json(400, { error: 'model_not_allowed' })

  const raw = Array.isArray(body?.messages) ? body.messages.slice(-30) : []
  if (!raw.length || raw.some((m: any) => !m || typeof m.role !== 'string' || typeof m.content !== 'string')) {
    return json(400, { error: 'bad_messages' })
  }

  const key = envGet('DEEPSEEK_API_KEY') || envGet('AI_API_KEY')
  if (!key) {
    return json(503, {
      error: 'service_not_configured',
      message: '本站 AI 代理暂未配置 DEEPSEEK_API_KEY，可先用本地规则引擎，或在设置里填自己的接口'
    })
  }

  const temperature = Number(body?.temperature ?? 0.7)
  const maxTokens = Number(body?.max_tokens ?? 1200)
  const wantStream = body?.stream === true
  const payload = {
    model,
    messages: raw.map((m: any) => ({ role: clip(m.role, 20), content: clip(m.content, 12000) })),
    temperature: Number.isFinite(temperature) ? Math.min(1.5, Math.max(0, temperature)) : 0.7,
    max_tokens: Number.isFinite(maxTokens) ? Math.min(MAX_TOKENS_CAP, Math.max(MIN_TOKENS, Math.round(maxTokens))) : 1200,
    stream: wantStream,
    ...(body?.response_format?.type === 'json_object' ? { response_format: { type: 'json_object' } } : {})
  }

  let upstream: Response
  try {
    upstream = await fetch(UPSTREAM, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
    })
  } catch {
    return json(502, { error: 'upstream_unreachable' })
  }

  if (!upstream.ok) return json(502, { error: 'upstream_error', status: upstream.status })

  if (wantStream) {
    return new Response(upstream.body, {
      status: 200,
      headers: {
        'content-type': upstream.headers.get('content-type') || 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store, no-transform',
        'x-accel-buffering': 'no'
      }
    })
  }

  const data = await upstream.json().catch(() => null)
  const choice = data?.choices?.[0]
  const content = choice?.message?.content
  if (typeof content !== 'string' || !content) return json(502, { error: 'invalid_upstream_response' })
  return json(200, {
    id: 'proxy-' + Date.now().toString(36),
    object: 'chat.completion',
    model,
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: choice?.finish_reason || 'stop' }],
    usage: data?.usage
  })
}
