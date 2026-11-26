export const PROVIDERS = [
  {
    id: 'deepseek',
    name: 'DeepSeek 官方',
    baseURL: 'https://api.deepseek.com/v1',
    web: '/functions/v1/app',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    recommend: 'deepseek-chat',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    note: '网页版经本站代理读取服务端密钥；桌面版可填密钥或设置 DEEPSEEK_API_KEY'
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    baseURL: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4-flash', 'glm-4-plus', 'glm-4-air'],
    recommend: 'glm-4-plus',
    keyUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    note: 'glm-4-flash 免费，适合先跑通'
  },
  {
    id: 'moonshot',
    name: 'Kimi / 月之暗面',
    baseURL: 'https://api.moonshot.cn/v1',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
    recommend: 'moonshot-v1-32k',
    keyUrl: 'https://platform.moonshot.cn/console/api-keys',
    note: '长文本能力好'
  },
  {
    id: 'dashscope',
    name: '通义千问',
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-plus', 'qwen-max', 'qwen-turbo'],
    recommend: 'qwen-plus',
    keyUrl: 'https://bailian.console.aliyun.com/?apiKey=1',
    note: '同时提供 text-embedding-v3'
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseURL: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o'],
    recommend: 'gpt-4o-mini',
    keyUrl: 'https://platform.openai.com/api-keys',
    note: '需要可访问境外网络'
  },
  {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    baseURL: 'https://api.siliconflow.cn/v1',
    models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-7B-Instruct'],
    recommend: 'deepseek-ai/DeepSeek-V3',
    keyUrl: 'https://cloud.siliconflow.cn/account/ak',
    note: '开源模型聚合，嵌入模型 BAAI/bge-m3 可用'
  },
  {
    id: 'ollama',
    name: '本地 Ollama',
    baseURL: 'http://127.0.0.1:11434/v1',
    models: ['qwen2.5:7b', 'glm4:9b', 'llama3.1:8b'],
    recommend: 'qwen2.5:7b',
    keyUrl: 'https://ollama.com/library',
    note: '完全离线，密钥随便填，需先 ollama serve',
    keyOptional: true
  },
  { id: 'custom', name: '自定义兼容接口', baseURL: '', models: [], recommend: '', keyUrl: '', note: '任何 OpenAI 兼容的 /chat/completions 服务' }
]

export const EMBED_PROVIDERS = [
  { id: 'siliconflow', name: '硅基流动', baseURL: 'https://api.siliconflow.cn/v1', models: ['BAAI/bge-m3', 'BAAI/bge-large-zh-v1.5'], recommend: 'BAAI/bge-m3' },
  { id: 'dashscope', name: '通义千问', baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: ['text-embedding-v3', 'text-embedding-v2'], recommend: 'text-embedding-v3' },
  { id: 'openai', name: 'OpenAI', baseURL: 'https://api.openai.com/v1', models: ['text-embedding-3-small', 'text-embedding-3-large'], recommend: 'text-embedding-3-small' },
  { id: 'ollama', name: '本地 Ollama', baseURL: 'http://127.0.0.1:11434/v1', models: ['nomic-embed-text', 'bge-m3'], recommend: 'nomic-embed-text', keyOptional: true },
  { id: 'custom', name: '自定义', baseURL: '', models: [], recommend: '' }
]

export function presetOf(id) {
  return PROVIDERS.find((p) => p.id === id) || null
}

/** 浏览器里跑同一份引擎时，带 web 字段的预设改走同源站点函数 */
const IS_WEB = typeof window !== 'undefined'

export class AiError extends Error {
  constructor(message, kind = 'unknown', detail) {
    super(message)
    this.kind = kind
    this.detail = detail
  }
}

function normalizeBase(url) {
  return String(url || '').replace(/\/+$/, '')
}

function deepseekEnvKey() {
  if (typeof process === 'undefined' || !process.env) return ''
  return process.env.DEEPSEEK_API_KEY || process.env.AI_API_KEY || ''
}

export function chatConfig(settings) {
  const ai = settings?.ai || {}
  const provider = ai.provider || 'deepseek'
  const preset = presetOf(provider)
  const proxied = !!(IS_WEB && preset?.web)
  const baseURL = normalizeBase(proxied ? preset.web : ai.baseURL || preset?.baseURL)
  const model = ai.model || preset?.recommend || ''
  const apiKey = ai.apiKey || (provider === 'deepseek' ? deepseekEnvKey() : '')
  return { provider, baseURL, apiKey, model, temperature: ai.temperature ?? 0.7, maxTokens: ai.maxTokens ?? 2200, preset, proxied }
}

export function aiReady(settings) {
  const c = chatConfig(settings)
  const preset = c.preset
  if (!c.baseURL || !c.model) return false
  if (!c.apiKey && !preset?.keyOptional && !c.proxied) return false
  return true
}

function mapHttpError(status, bodyText, cfg) {
  const snippet = String(bodyText || '').slice(0, 300)
  if (status === 401 || status === 403) return new AiError('密钥无效或没有该模型权限（' + status + '）', 'auth', snippet)
  if (status === 404) return new AiError('接口地址或模型名不存在，请检查服务商与模型（404）', 'notfound', snippet)
  if (status === 429) return new AiError('触发限流或余额不足（429），稍后再试', 'rate', snippet)
  if (status === 503) return new AiError('网页版 AI 代理暂不可用（未配置密钥或正在维护）；可先用本地规则引擎，或在设置里填自己的接口', 'config', snippet)
  if (status >= 500) return new AiError('服务商暂时不可用（' + status + '）', 'server', snippet)
  return new AiError('接口返回 ' + status, 'http', snippet)
}

async function request(cfg, path, payload, signal) {
  let res
  try {
    res = await fetch(normalizeBase(cfg.baseURL) + path, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(cfg.apiKey ? { authorization: 'Bearer ' + cfg.apiKey } : {})
      },
      body: JSON.stringify(payload),
      signal
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new AiError('无法连接 ' + normalizeBase(cfg.baseURL) + '，请检查网络、接口地址或服务是否已启动', 'network', e.message)
  }
  if (!res.ok) {
    const t = await res.text().catch(() => '')
    throw mapHttpError(res.status, t, cfg)
  }
  return res
}

function assertFinishReason(payload, text) {
  const choice = payload?.choices?.[0]
  const reason = choice?.finish_reason
  if (reason === 'length') throw new AiError('模型输出被 max_tokens 截断，请在设置里调大', 'truncated')
  if (!text) throw new AiError('模型返回空内容', 'empty')
}

export async function complete({ settings, messages, signal, json = false, temperature, maxTokens }) {
  const cfg = chatConfig(settings)
  if (!cfg.baseURL || !cfg.model) throw new AiError('尚未配置 AI 接口', 'unconfigured')
  const payload = {
    model: cfg.model,
    messages,
    stream: false,
    temperature: temperature ?? cfg.temperature
  }
  if (maxTokens ?? cfg.maxTokens) payload.max_tokens = maxTokens ?? cfg.maxTokens
  if (json) payload.response_format = { type: 'json_object' }
  const res = await request(cfg, '/chat/completions', payload, signal)
  const data = await res.json().catch(() => null)
  const text = data?.choices?.[0]?.message?.content || ''
  if (json) {
    try {
      return { text: JSON.parse(stripJsonFence(text)), raw: text, usage: data?.usage, model: cfg.model }
    } catch {
      throw new AiError('AI 返回的 JSON 无法解析，已改用本地规则结果', 'badjson', String(text).slice(0, 200))
    }
  }
  assertFinishReason(data, text)
  return { text, raw: text, usage: data?.usage, model: cfg.model }
}

/** 流式：onDelta 收到增量文本，返回完整文本 */
export async function stream({ settings, messages, signal, onDelta, temperature, maxTokens }) {
  const cfg = chatConfig(settings)
  if (!cfg.baseURL || !cfg.model) throw new AiError('尚未配置 AI 接口', 'unconfigured')
  const res = await request(
    cfg,
    '/chat/completions',
    {
      model: cfg.model,
      messages,
      stream: true,
      temperature: temperature ?? cfg.temperature,
      ...(maxTokens ?? cfg.maxTokens ? { max_tokens: maxTokens ?? cfg.maxTokens } : {})
    },
    signal
  )
  if (!res.body) {
    const data = await res.json().catch(() => null)
    const text = data?.choices?.[0]?.message?.content || ''
    if (onDelta && text) onDelta(text)
    return { text, model: cfg.model }
  }
  const decoder = new TextDecoder('utf-8')
  let buf = ''
  let full = ''
  for await (const chunk of res.body) {
    buf += decoder.decode(chunk, { stream: true })
    let idx
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim()
      buf = buf.slice(idx + 1)
      if (!line || line.startsWith(':')) continue
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (data === '[DONE]') continue
      try {
        const obj = JSON.parse(data)
        const delta = obj?.choices?.[0]?.delta?.content || obj?.choices?.[0]?.text || ''
        if (delta) {
          full += delta
          if (onDelta) onDelta(delta)
        }
      } catch {
        // 忽略不完整或非法的数据帧
      }
    }
  }
  if (!full) throw new AiError('模型没有返回可用内容', 'empty')
  return { text: full, model: cfg.model }
}

export function stripJsonFence(text) {
  let t = String(text || '').trim()
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  const first = t.indexOf('{')
  const last = t.lastIndexOf('}')
  if (first >= 0 && last > first) t = t.slice(first, last + 1)
  return t.trim()
}

export async function testConnection(settings) {
  const cfg = chatConfig(settings)
  if (!cfg.baseURL) throw new AiError('接口地址为空', 'unconfigured')
  if (!cfg.apiKey && !cfg.preset?.keyOptional && !cfg.proxied) throw new AiError('密钥为空', 'unconfigured')
  const started = Date.now()
  const { text } = await complete({
    settings,
    messages: [
      { role: 'system', content: '你是一个只回一句话的连通性测试助手。' },
      { role: 'user', content: '用不超过 12 个字问候用户，并自报模型名。' }
    ],
    temperature: 0.3,
    maxTokens: 60
  })
  return { ok: true, latency: Date.now() - started, reply: text.trim(), model: cfg.model, baseURL: cfg.baseURL }
}

export function embedConfig(settings) {
  const e = settings?.knowledge?.embedding || {}
  const preset = EMBED_PROVIDERS.find((p) => p.id === e.provider)
  return {
    provider: e.provider || 'custom',
    baseURL: normalizeBase(e.baseURL || preset?.baseURL),
    apiKey: e.apiKey || settings?.ai?.apiKey || '',
    model: e.model || preset?.recommend || '',
    preset
  }
}

export async function embed({ settings, texts, signal }) {
  const cfg = embedConfig(settings)
  if (!cfg.baseURL || !cfg.model) throw new AiError('尚未配置嵌入服务', 'unconfigured')
  const payload = { model: cfg.model, input: texts.length > 1 ? texts : texts[0] }
  const res = await request(cfg, '/embeddings', payload, signal)
  const data = await res.json().catch(() => null)
  const rows = data?.data
  if (!Array.isArray(rows) || rows.length !== texts.length) throw new AiError('嵌入接口返回数量不匹配', 'badembed')
  return rows.map((r) => r.embedding)
}
