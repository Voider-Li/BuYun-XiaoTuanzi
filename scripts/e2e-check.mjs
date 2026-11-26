const B = 'http://127.0.0.1:5178/api'
const g = async (p) => { const r = await fetch(B + p); return { status: r.status, body: await r.json().catch(() => null) } }
const j = async (m, p, d) => { const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }); return { status: r.status, body: await r.json().catch(() => null) } }
const sse = async (p, d) => {
  const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, body: JSON.stringify(d) })
  const t = await r.text()
  return t.split('\n').filter((l) => l.startsWith('event:') || l.startsWith('data:')).slice(0, 6).join(' | ')
}

const ID = 'a14b47d8-4e7f-46f6-9a42-1541b95faa50'
const out = []
const log = (k, v) => out.push(`${k}: ${v}`)

// 1. 修复此前用 curl 造出的乱码档案（走 UI 同一个接口，UTF-8 正确）
const before = (await g('/people')).body.items.find((x) => x.id === ID)
const repaired = await j('PUT', `/people/${ID}`, {
  name: '林小满',
  gender: before.gender,
  relation: '我自己',
  calendarType: before.calendarType,
  leapMonth: before.leapMonth,
  birth: before.birth,
  birthPlace: '杭州',
  longitude: before.longitude,
  note: ''
})
log('修复档案', repaired.body.person.name + ' / ' + repaired.body.person.relation + ' / ' + repaired.body.person.birthPlace + ' · 失效缓存 ' + JSON.stringify(repaired.body.invalidated))

// 2. 新增临时档案（验证 UTF-8 写入），随后删除
const created = await j('POST', '/people', { name: '测试甲', gender: 'male', relation: '联调用', calendarType: 'lunar', leapMonth: false, birth: { year: 1990, month: 5, day: 20, hour: 23, minute: 30 }, longitude: 116.4 })
log('新建农历档案', created.body.person.name + ' 公历换算输入 ' + JSON.stringify(created.body.person.birth))
const chartTmp = await g(`/chart?personId=${created.body.person.id}`)
log('排盘', chartTmp.body.pillars.map((p) => p.ganZhi).join(' ') + ' · ' + chartTmp.body.strength.level + ' · 喜用' + chartTmp.body.yongShen.xi.join('') + ' · 生肖' + chartTmp.body.shengXiao + ' ' + chartTmp.body.xingZuo)
log('真太阳时', JSON.stringify(chartTmp.body.trueSolar.applied) + ' ' + chartTmp.body.trueSolar.totalMinutes + ' 分钟 · ' + (chartTmp.body.resolutionNotes || []).join('；'))

// 3. 每日运势：同一人同一天两次读取必须完全一致
const d1 = await g(`/fortune/daily?personId=${ID}&date=2026-11-19`)
const d2 = await g(`/fortune/daily?personId=${ID}&date=2026-11-19`)
const strip = (x) => JSON.stringify({ s: x.body.overall.score, d: x.body.dims, l: x.body.lucky, a: x.body.actions, su: x.body.overall.summary })
log('每日运势一致', strip(d1) === strip(d2) ? '完全一致（本地规则引擎）' : '不一致！')
log('每日字段', Object.keys(d1.body).join(','))
log('无 AI 降级', d1.body.aiSkipped || d1.body.fallbackReason || '（无）')

// 4. 整月
const m1 = await g(`/fortune/monthly?personId=${ID}&year=2026&month=11`)
log('整月', `概览${m1.body.overview.score}分 周${m1.body.weeks.length}段 日${m1.body.days.length}天 关键日${m1.body.keyDays.map((k) => k.date.slice(8)).join('/')}`)

// 5. 未配置 AI 时的降级表现
log('分析缓存', JSON.stringify(await g(`/analysis?personId=${ID}`)).slice(0, 40))
log('分析流式', await sse('/analysis/stream', { personId: ID }))
log('合盘流式', await sse('/synastry/stream', { a: { personId: ID }, b: { personId: created.body.person.id } }))
log('聊天流式', await sse('/chat/stream', { personId: ID, question: '我五行缺什么', history: [] }))

// 6. 合盘本地预览（草稿 + 已存）
const syn = await j('POST', '/synastry/preview', { a: { personId: ID }, b: { draft: { name: '临时乙', gender: 'female', calendarType: 'solar', birth: { year: 1992, month: 3, day: 8, hour: 7, minute: 0 }, longitude: 121.5 } } })
log('合盘预览', `${syn.body.a.name} × ${syn.body.b.name} = ${syn.body.synastry.score}分 ${syn.body.synastry.level} · 分项${syn.body.synastry.dims.length} · 信号${syn.body.synastry.notes.length}条`)

// 7. 知识库
const st = await g('/knowledge/status')
log('索引', `${st.body.docCount}篇 ${st.body.chunkCount}段 mode=${st.body.mode} built=${st.body.built}`)
const hit = await j('POST', '/knowledge/search', { query: '日主弱 用印 行运', topK: 3 })
log('检索', `${hit.body.hits.length}条 mode=${hit.body.mode} 首条 ${hit.body.hits[0]?.title || '无'}`)

// 8. 缓存清单 + 导出
const cache = await g('/cache')
log('缓存条目', cache.body.items.map((i) => `${i.kind}=${i.at ? String(i.at).slice(0, 10) : '-'}`).slice(0, 6).join(' ') || '（当前无缓存：未配置 AI 时本地结果不落盘）')
const exp = await (await fetch(B + '/export')).json()
const cacheCount = ['daily', 'analysis', 'synastry', 'monthly'].reduce((n, k) => n + (exp[k]?.length || 0), 0)
log('导出', `app=${exp.app} v${exp.version} people=${exp.people.items.length} 知识=${exp.knowledge.length}篇 缓存条目=${cacheCount} settings=${!!exp.settings}`)

// 9. 清理本次联调档案
const del = await j('DELETE', `/people/${created.body.person.id}`)
log('清理', `removed=${del.body.removed} clearedCache=${del.body.cleared} 剩余${del.body.people.length}人`)

console.log(out.join('\n'))
