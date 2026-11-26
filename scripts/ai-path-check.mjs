/**
 * AI 路径联调：把设置临时指向 scripts/mock-ai.mjs，验证流式解析、JSON 归一、缓存与失效，最后恢复原设置。
 * 前置：node server/index.js 与 node scripts/mock-ai.mjs 都在跑。
 */
const B = 'http://127.0.0.1:5178/api'
const MOCK = 'http://127.0.0.1:5199/v1'
const out = []
const log = (k, v) => out.push(`${k}: ${v}`)

const g = async (p) => {
  const r = await fetch(B + p)
  return { status: r.status, body: await r.json().catch(() => null) }
}
const j = async (m, p, d) => {
  const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
  return { status: r.status, body: await r.json().catch(() => null) }
}
async function streamCollect(p, d) {
  const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, body: JSON.stringify(d) })
  const text = await r.text()
  let deltas = ''
  let done = null
  let err = null
  let meta = null
  let event = 'message'
  for (const line of text.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    else if (line.startsWith('data:')) {
      const payload = line.slice(5).trim()
      let obj = {}
      try {
        obj = JSON.parse(payload)
      } catch {
        obj = { text: payload }
      }
      if (event === 'delta') deltas += obj.t ?? ''
      else if (event === 'done') done = obj
      else if (event === 'error') err = obj
      else if (event === 'meta') meta = obj
    }
  }
  return { deltas, done, err, meta }
}

const boot = await g('/bootstrap')
const original = boot.body.settings
const mockAi = { ...original.ai, provider: 'custom', baseURL: MOCK, apiKey: 'mock-key', model: 'mock-chat' }
const ID = boot.body.people[0].id
log('原始状态', `${boot.body.people.length}人 AI已配=${boot.body.aiReady}`)

// 临时切到 mock 接口
await j('PUT', '/settings', { ai: mockAi })
const test = await j('POST', '/ai/test', {})
log('连接自检', `status=${test.status} ok=${test.body?.ok} model=${test.body?.model || test.body?.echo?.model || ''} ${JSON.stringify(test.body?.reply || test.body?.sample || '').slice(0, 40)}`)

// 每日：AI 生成分数与文案，代码统一换算星级和等级
const firstDaily = await g(`/fortune/daily?personId=${ID}&date=2026-11-19`)
const aiDaily = await g(`/fortune/daily?personId=${ID}&date=2026-11-19&refresh=1`)
const scoreOk = aiDaily.body.overall?.score === 78
  && aiDaily.body.overall?.todayScore === 4
  && aiDaily.body.overall?.level === '吉顺'
  && aiDaily.body.dims?.romance?.score === 64
  && aiDaily.body.dims?.career?.score === 86
  && aiDaily.body.dims?.wealth?.score === 41
  && aiDaily.body.dims?.health?.score === 73
log(
  '每日（AI）',
  `source=${aiDaily.body.source} 分=${aiDaily.body.overall?.score}(${aiDaily.body.overall?.level}) ${aiDaily.body.overall?.todayScore}星 评分校验=${scoreOk} 宜${aiDaily.body.actions?.yi?.length}条 忌${aiDaily.body.actions?.ji?.length}条`
)
log('每日首次', `source=${firstDaily.body.source} cached=${firstDaily.body.cached}`)
log('每日文案', String(aiDaily.body.overall?.summary || '').slice(0, 42) + '…')
const again = await g(`/fortune/daily?personId=${ID}&date=2026-11-19`)
log('每日缓存命中', `cached=${again.body.cached} source=${again.body.source}`)

await j('PUT', '/settings', { ai: { ...mockAi, model: 'bad-json' } })
const fallback = await g(`/fortune/daily?personId=${ID}&date=2026-11-19&refresh=1`)
log('每日失败回落', `source=${fallback.body.source} version=${fallback.body.version} ${fallback.body.overall?.score}分 ${fallback.body.overall?.todayScore}星 ${fallback.body.overall?.level} reason=${fallback.body.fallbackReason || '无'}`)
await j('PUT', '/settings', { ai: mockAi })

// 整月：一次调用覆盖全月
const aiMonth = await g(`/fortune/monthly?personId=${ID}&year=2026&month=11&refresh=1`)
const noted = (aiMonth.body.days || []).filter((d) => d.note).length
log(
  '整月（AI）',
  `source=${aiMonth.body.source} 均分${aiMonth.body.overview?.score} 周${aiMonth.body.weeks?.length}段 日${aiMonth.body.days?.length}天 有简评${noted}天 建议${aiMonth.body.advice?.length}条`
)
log('月度概览', String(aiMonth.body.overview?.text || aiMonth.body.overview?.summary || '').slice(0, 42) + '…')

// 命盘分析：流式 + 六节结构
const ana = await streamCollect('/analysis/stream', { personId: ID })
log('分析流式', `增量${ana.deltas.length}字 错误=${ana.err?.message || '无'}`)
log('分析结构', ana.done ? `${ana.done.steps?.length}节 缺失[${(ana.done.missing || []).join(',')}] 知识=${ana.done.knowledge?.mode}` : '无 done')

// 合盘：两人都存档 → 落缓存
const other = await j('POST', '/people', { name: '陈某', gender: 'male', relation: '朋友', calendarType: 'solar', birth: { year: 1993, month: 4, day: 18, hour: 9, minute: 0 }, longitude: 121.47 })
const pair = await streamCollect('/synastry/stream', { a: { personId: ID }, b: { personId: other.body.person.id }, refresh: false })
const parsed = pair.done?.parsed
log('合盘流式', `增量${pair.deltas.length}字 ${pair.err?.message || ''} 分${pair.done?.score}(${pair.done?.level})`)
log(
  '合盘结构',
  parsed ? `对照${parsed.traits?.length}行 沟通${(parsed.comm || '').length}字 冲突${(parsed.conflict || '').length}字 成长${(parsed.growth || '').length}字 八天${parsed.dayNotes?.filter((d) => d.note).length}条 建议${parsed.advice?.length}条` : '无'
)
const cachedPair = await g(`/synastry/cached?a=${ID}&b=${other.body.person.id}`)
log('合盘缓存', `cached=${cachedPair.body?.cached} 分项${cachedPair.body?.dims?.length} 八天${cachedPair.body?.days?.length}`)

// 聊天：meta 先回，正文流式
const chat = await streamCollect('/chat/stream', { personId: ID, question: '我五行喜什么，事业上怎么用', history: [] })
log('聊天', `增量${chat.deltas.length}字 meta目标=${chat.meta?.target?.name || '无'} 知识=${chat.meta?.knowledge?.mode} 命中${chat.meta?.knowledge?.hits?.length || 0}`)

// 缓存清单
const cache = await g('/cache')
log('缓存清单', cache.body.items.map((i) => `${i.kind}/${String(i.personId).slice(0, 8)}/${i.at ? String(i.at).slice(0, 10) : '-'}`).join(' '))

// 改出生时辰 → 缓存应失效
const person = (await g('/people')).body.items.find((p) => p.id === ID)
const shifted = await j('PUT', `/people/${ID}`, { ...person, birth: { ...person.birth, hour: (person.birth.hour + 3) % 24 } })
log('改盘失效', `invalidated=${JSON.stringify(shifted.body.invalidated)}`)
const staleAna = await g(`/analysis?personId=${ID}`)
log('分析标记过期', `stale=${staleAna.body?.stale} reason=${staleAna.body?.reason || '-'}`)
const coldDaily = await g(`/fortune/daily?personId=${ID}&date=2026-11-19`)
log('每日重算', `cached=${coldDaily.body.cached} 分${coldDaily.body.overall?.score}`)
await j('PUT', `/people/${ID}`, { ...person })

// 恢复原始设置并清理临时数据
await j('PUT', '/settings', { ai: original.ai })
const restored = await g('/bootstrap')
log('恢复设置', `AI已配=${restored.body.aiReady} baseURL=${restored.body.settings.ai.baseURL.slice(0, 24)}`)
await j('DELETE', `/people/${other.body.person.id}`)
for (const kind of ['daily', 'monthly', 'analysis', 'synastry']) await j('DELETE', `/cache/${kind}`)
const after = await g('/cache')
log('清理', `剩余档案=${(await g('/people')).body.items.length} 剩余缓存=${after.body.items.length}`)

console.log(out.join('\n'))
