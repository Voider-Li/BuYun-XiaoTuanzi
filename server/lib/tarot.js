/**
 * 塔罗抽牌与解读引擎（全部本地，不消耗 AI）。
 *
 * 三条原则，对应开发时的三个坑：
 * 1. 熵只来自 WebCrypto 的 crypto.getRandomValues。生日、八字、日期是「个人因子」，只负责让这局牌可归属，不充当随机源。
 * 2. 洗牌用倒序 Fisher-Yates + 拒绝采样取整，杜绝取模偏差；牌序与正逆位分两次独立随机。
 * 3. 牌一旦定下即封存，用户点第几张只是从已洗好的牌序里取，改变不了分布，也刷不出想要的牌。
 */
import { sha256Bytes, sha256Hex, randomHex } from './sha256.js'
import { DECK, SUITS, cardById, numberHint } from './tarot-deck.js'
import { SPREADS, spreadByKey, lensOf } from './tarot-spreads.js'
import * as G from './ganzhi.js'

const TAROT_DISCLAIMER = '塔罗属于娱乐与自我梳理的工具，牌面不构成医疗、法律、投资或人生重大决策的依据。同一件事不必反复占，答案在你自己的判断里。'

/** 个人因子：稳定、可展示、零熵 */
export function personalFactor(chart, dateStr) {
  const key = chart?.chartKey || 'anon'
  const dayGz = chart?.pillars?.[2]?.ganZhi || ''
  return `${key}|${dayGz}|${dateStr}`
}

/** 128 位真熵 + 个人因子 → 可复现的种子 */
export function newSeed(chart, dateStr) {
  const entropy = randomHex(16)
  const factor = personalFactor(chart, dateStr)
  const seed = sha256Hex(`${factor}#${entropy}`)
  return { seed, entropy, factor }
}

/** sha256 计数器模式的确定性随机流；int() 用拒绝采样消除取模偏差 */
function makeRng(seed, tag = '') {
  let counter = 0
  let buf = new Uint8Array(0)
  function next32() {
    while (buf.length < 4) {
      const block = sha256Bytes(`${seed}#${tag}#${counter++}`)
      const merged = new Uint8Array(buf.length + block.length)
      merged.set(buf)
      merged.set(block, buf.length)
      buf = merged
    }
    const v = new DataView(buf.buffer, buf.byteOffset, 4).getUint32(0)
    buf = buf.subarray(4)
    return v
  }
  function int(max) {
    if (max <= 1) return 0
    const limit = Math.floor(0x100000000 / max) * max
    let v = next32()
    while (v >= limit) v = next32()
    return v % max
  }
  return { int, pick: (arr) => arr[int(arr.length)] }
}

/** 倒序 Fisher-Yates：唯一不会产生位置偏差的经典洗牌 */
function shuffleDeck(rng) {
  const arr = DECK.map((c) => c.id)
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(i + 1)
    const t = arr[i]
    arr[i] = arr[j]
    arr[j] = t
  }
  return arr
}

/** 从种子重算整副牌序与正逆位，纯函数，任何时候都能复核 */
export function deal(seed, reversals = true) {
  const order = shuffleDeck(makeRng(seed, 'deck'))
  const rng = makeRng(seed, 'flip')
  const revs = order.map(() => (reversals ? rng.int(2) === 1 : false))
  return { order, revs }
}

/** 复核：用存档里的 seed 重算一遍，和记录的牌面对得上才算没被动过 */
export function verifyDeal(seed, reversals, recorded) {
  const { order, revs } = deal(seed, reversals)
  const rows = recorded.map((r) => ({ index: r.index, id: order[r.index], reversed: !!revs[r.index] }))
  const match = rows.every((e, i) => e.id === recorded[i].id && e.reversed === !!recorded[i].reversed)
  return { match, rows }
}

const RANK_NOTE = {
  ace: '不止一个新开头同时冒头，先选一个真的开始',
  two: '好几处都在等你表态，拖着不选也是选择',
  ten: '收尾的牌扎堆，这一段到了该结的时候',
  knight: '推进的力量多，节奏会比平时快，先看方向再加油',
  king: '规则和权威出场多，这件事得按流程谈',
  seven: '好几处都要守，别同时守两个阵地'
}

const MAJOR_NOTE = {
  'major-0': '愚者在场：有一个循环真的刚开始',
  'major-10': '命运之轮在场：阶段在换，主动权不全在你手上',
  'major-13': '死神在场：有东西必须结束才腾得出位置',
  'major-16': '高塔在场：某个一直靠假设撑着的地方正在塌',
  'major-21': '世界在场：有一个循环正在合上，可以宣布结束',
  'major-15': '恶魔在场：有个你不太想承认的上瘾点在分配你的时间',
  'major-18': '月亮在场：信息不足的部分正被想象填满，今晚不适合下结论',
  'major-12': '倒吊人在场：这一格使不上劲，硬推只是消耗'
}

const ACTION = {
  wands: [
    '挑一件只靠你自己就能推进的事，{t}做完它，不等任何人回复',
    '把最大那件事切成三段，{t}只做第一段的前二十分钟',
    '{t}给还在等人回话的那件事发一句明确的催，把期限写进去',
    '先在日历上占住两个整块时间，{t}把最难的那块放在你效率最高的时段'
  ],
  cups: [
    '{t}把一直没说的那句感受，换成一件具体的事说出来，别用反问',
    '约当事人当面或电话说，{t}不要在聊天窗口里解决这件事',
    '{t}先把自己的那一份照顾好，再决定要不要继续给',
    '写下「我真正想要的是」后面那句完整的话，{t}给它一个可验证的第一步'
  ],
  swords: [
    '{t}把想法写成一页纸：事实、推断、待确认三栏，写完再决定说不说',
    '挑一个最容易误会的说法，{t}拿一句话去跟对方当面对一下',
    '{t}把手上两套标准摆在一起比较，选一套并写下你要付的代价',
    '先停止推演：{t}只做信息收集，不做判断'
  ],
  pentacles: [
    '{t}把数字算清楚：预算、时长、到手多少，算完再谈感受',
    '先做能落地的那一半，{t}把它交付出去，另一半允许延后',
    '{t}清理掉一件一直在漏钱或漏时间的东西，写明它从哪天起停',
    '给这件事设一个可检查的节点，{t}之后回来看数字而不是看心情'
  ],
  major: [
    '{t}先别动这件事，把已知的三条事实写下来，贴在你看得见的地方',
    '{t}找一个真做过这件事的人问十五分钟，比自己推演一周有效',
    '把这件事放到更长的时间轴上：{t}写一句「一年后我在意的是不是它」'
  ]
}

const REV_ACTION = [
  '阻力在内部：{t}先承认自己不想做的那一部分，再决定做不做',
  '时机未到：{t}只做一件不可逆成本最低的小事，探一下再收手',
  '先把已经在消耗你的那一头切断：{t}停止对它投入时间'
]

const TIME_POOL = ['今天之内', '明天上午之前', '本周内', '两周内', '这个月内', '下一个节气之前']

function timeFor(rng) {
  return TIME_POOL[rng.int(TIME_POOL.length)]
}

function fill(t, time) {
  return t.replace(/\{t\}/g, time)
}

/* ---------------------------------- 解读拼装 ---------------------------------- */

function tallyCards(cards) {
  const suits = { wands: 0, cups: 0, swords: 0, pentacles: 0 }
  const wx = {}
  let majors = 0
  let revCount = 0
  const rankCount = {}
  for (const c of cards) {
    if (c.arcana === 'major') majors++
    else suits[c.suit] = (suits[c.suit] || 0) + 1
    if (c.wx) wx[c.wx] = (wx[c.wx] || 0) + 1
    if (c.reversed) revCount++
    const r = c.rank
    if (r) rankCount[r] = (rankCount[r] || 0) + 1
  }
  const entries = Object.entries(suits).map(([k, v]) => ({ key: k, cn: SUITS[k].cn, field: SUITS[k].field, wx: SUITS[k].wx, count: v }))
  entries.sort((a, b) => b.count - a.count)
  const dominant = entries[0].count >= 2 ? entries[0] : null
  return { suits: entries, wx, majors, minors: cards.length - majors, revCount, rankCount }
}

function relationsOf(cards, st, spreadKey) {
  const out = []
  const n = cards.length
  const add = (t) => {
    if (t && !out.includes(t)) out.push(t)
  }
  const dom = st.suits[0]
  if (dom && dom.count >= 2 && n >= 3) add(`${dom.count} 张落在${dom.cn}：这次的主题集中在${dom.field}，其余花色只是背景，别抓错重点。`)
  else if (n >= 3) add(`${n} 张牌分散在多个花色：这件事牵扯的面比你以为的宽，一次只解决一头。`)
  if (st.majors >= Math.max(3, Math.ceil(n / 2))) add(`${st.majors} 张大阿卡纳：这股力量不全由你安排，它更像阶段课题，处理方式比结果重要。`)
  if (st.majors === 0 && n >= 3) add('一张大牌都没有：这是能靠具体动作改变的局，不用等天意。')
  if (st.revCount * 2 >= n && n >= 3) add(`${st.revCount} 张逆位：阻力主要来自延迟和内部，不是外部条件不给。`)
  else if (st.revCount === 0 && n >= 3) add('全部正位：牌面没有明显的内伤，卡点在事情本身。')
  for (const c of cards) {
    // 逆位落在障碍那一格，意思是延迟不是堵死，这点得说清
    if (c.reversed && /obstacle|cross|root|no|cost/.test(c.positionKey)) add(`「${c.positionLabel}」是逆位的${c.name}：这一处是走得慢，不是走不通，先把能挪开的部分挪开。`)
    if (c.arcana === 'major' && /action|result|outcome|ahead/.test(c.positionKey)) add(`「${c.positionLabel}」抽到${c.name}：下一步的方向性很强，不太取决于你这次投多少力。`)
    if (MAJOR_NOTE[c.id]) add(MAJOR_NOTE[c.id] + '。')
  }
  for (const [rank, count] of Object.entries(st.rankCount)) {
    if (count >= 2 && RANK_NOTE[rank]) add(`${count} 张同阶位：${RANK_NOTE[rank]}。`)
  }
  // 相邻两牌的五行生克：牌与牌的关系比单张牌义更值得说，各取一条就够
  let shengLine = ''
  let keLine = ''
  for (let i = 0; i < n - 1; i++) {
    const a = cards[i]
    const b = cards[i + 1]
    if (!a.wx || !b.wx || a.wx === b.wx) continue
    if (!shengLine && G.WX_SHENG[a.wx] === b.wx) shengLine = `${a.name}（${a.wx}）生${b.name}（${b.wx}）：前一步的成果正好喂给后一步，顺序别倒过来做。`
    if (!keLine && G.WX_KE[a.wx] === b.wx) keLine = `${a.name}（${a.wx}）克${b.name}（${b.wx}）：前一张压住后一张，${a.field}没处理完，${b.field}就推不动。`
  }
  add(keLine)
  add(shengLine)
  if (n >= 3) {
    const first = cards[0]
    const last = cards[n - 1]
    if (first.suit && first.suit === last.suit) add(`首尾同为${SUITS[first.suit].cn}：绕一圈还是回到${SUITS[first.suit].domain}，中间那些变化不改变主线。`)
  }
  if (!out.length) {
    add(n === 1
      ? `单张牌不下结论，只给今天的着力点：${cards[0].kw}。`
      : `${cards.map((c) => c.name).join('、')}各说一件事：${cards.map((c) => c.field).join('、')}。按位置顺序读，别把它们混成一句好话。`)
  }
  if (spreadKey === 'yesno') return out.slice(0, 3)
  return out.slice(0, 5)
}

function actionsOf(cards, st, rng) {
  const advicePos = cards.find((c) => /action|result|ahead|outcome|key|core/.test(c.positionKey))
  const focus = advicePos || cards[cards.length - 1]
  const pool = focus.arcana === 'major' ? ACTION.major : ACTION[focus.suit] || ACTION.major
  const acts = []
  const used = new Set()
  const times = ['本周内', '今天之内', '两周内']
  for (let i = 0; i < 3; i++) {
    let t = pool[rng.int(pool.length)]
    if (used.has(t)) t = pool[(pool.indexOf(t) + 1) % pool.length]
    used.add(t)
    acts.push(fill(t, times[i % times.length]))
  }
  if (focus.reversed) acts.push(fill(REV_ACTION[rng.int(REV_ACTION.length)], timeFor(rng)))
  if (st.majors >= 3) acts.push('先给这件事定一个「什么时候算完」的时间点，否则它会一直占着你的注意力。')
  return acts.slice(0, 4)
}

function summaryOf(cards, st, spread) {
  const c1 = cards[0]
  const dom = st.dominant
  const revNote = st.revCount === 0 ? '没有逆位' : `${st.revCount} 张逆位`
  const suitNote = dom ? `主花色是${dom.cn}（${dom.count} 张）` : st.majors === cards.length ? '全是大阿卡纳' : '花色分散，没有占主导的那一类'
  const head = `这一局 ${cards.length} 张牌，${st.majors} 张来自大阿卡纳，${suitNote}，${revNote}。`
  const tone = `落在「${c1.positionLabel}」的${c1.name}先把调子定住：${c1.reversed ? c1.kwRev : c1.kwUp}。`
  const tail = spread.verdict
    ? '此牌阵以正逆位计票，票数只是把倾向说出来，真正拍板的还是你自己掌握的那些条件。'
    : '读的时候记住：先看位置在问什么，再看牌——同一张牌换一格，意思就变了。'
  return `${head}${tone}${tail}`
}

function verdictOf(cards) {
  const yes = cards.filter((c) => !c.reversed).length
  const no = cards.length - yes
  const answer = yes > no ? '倾向是' : no > yes ? '倾向否' : '牌面互掐'
  const key = cards.find((c) => c.positionKey === 'key')
  let note = `正位 ${yes} 张、逆位 ${no} 张，取多数记为「${answer}」。`
  if (key) note += key.arcana === 'major' ? `关键影响位是${key.name}（${key.reversed ? key.kwRev : key.kwUp}），这一处不全由你控制。` : `关键影响位是${key.name}（${key.reversed ? key.kwRev : key.kwUp}），成败看这一处。`
  return { yes, no, answer, note }
}

function chartEchoOf(cards, chart) {
  if (!chart || !chart.yongShen) return null
  const xi = chart.yongShen.xi || []
  const ji = chart.yongShen.ji || []
  const byWx = {}
  for (const c of cards) {
    const w = c.wx
    if (!w) continue
    byWx[w] = (byWx[w] || 0) + 1
  }
  const hits = []
  for (const [w, n] of Object.entries(byWx)) {
    const suitCn = Object.values(SUITS).find((s) => s.wx === w)?.cn || ''
    // 一张牌就说一张牌的话，别把「有一张」写成「这类牌多」
    if (xi.includes(w)) hits.push({ wx: w, suitCn, count: n, tone: 'good', text: n >= 2 ? `${n} 张${suitCn}属${w}，在你的喜用（${xi.join('、')}）里——这一类牌多，说明这件事你使得上劲。` : `${n} 张${suitCn}属${w}，正好在你的喜用（${xi.join('、')}）里，只是这张分量轻，借力得自己主动。` })
    else if (ji.includes(w)) hits.push({ wx: w, suitCn, count: n, tone: 'warn', text: n >= 2 ? `${n} 张${suitCn}属${w}，在你的忌神（${ji.join('、')}）里——这类牌扎堆，注意分辨进展和消耗。` : `${n} 张${suitCn}属${w}，落在忌神（${ji.join('、')}）里，只一张，提个醒不算预警。` })
  }
  const missing = xi.filter((w) => !byWx[w])
  if (missing.length) hits.push({ wx: missing.join('、'), count: 0, tone: 'mild', text: `这局一张${missing.join('、')}的牌都没有，而那是你的喜用——想借力的方向这次没在牌面上，得自己主动补。` })
  const hints = cards.map((c) => numberHint(c)).filter(Boolean)
  const note = `日主${chart.dayMaster?.name || chart.dayMaster?.gan || ''}，取${xi.join('、')}为用（娱乐向取象：权杖火、圣杯水、宝剑借木、星币土）。`
  return { name: chart.name || '', dayWx: chart.dayMaster?.wx || '', xi, ji, hits, hints, note }
}

/** 问题类型 → 牌阵建议（只影响选哪个牌阵，不影响概率；同分看优先级，特指的牌阵赢） */
export function suggestSpread(question) {
  const q = String(question || '')
  let best = 'triangle'
  let score = 0
  let prio = -1
  for (const s of SPREADS) {
    let v = 0
    for (const k of s.match || []) if (q.includes(k)) v++
    if (q.length > 40 && s.key === 'celtic') v += 1
    if (v > score || (v === score && v > 0 && (s.priority || 0) > prio)) {
      score = v
      prio = s.priority || 0
      best = s.key
    }
  }
  return { key: best, confident: score > 0 }
}

/** 从已封存的种子构建完整解读记录 */
export function buildReading({ question, spreadKey, picks, seed, entropy, factor, reversals = true, chart = null, dateStr, at }) {
  const spread = spreadByKey(spreadKey)
  const { order, revs } = deal(seed, reversals)
  const need = spread.positions.length
  const seen = new Set()
  // 越界、重复、非整数的牌位一律丢弃，剩下的不够就用牌序开头补齐——不让客户端塞假牌
  const chosen = (Array.isArray(picks) ? picks : [])
    .map((x) => Number(x))
    .filter((x) => Number.isInteger(x) && x >= 0 && x < order.length && !seen.has(x) && seen.add(x))
    .slice(0, need)
  for (let i = 0; chosen.length < need && i < order.length; i++) {
    if (!seen.has(i)) {
      seen.add(i)
      chosen.push(i)
    }
  }
  const rng = makeRng(seed, 'words')

  const cards = spread.positions.map((pos, i) => {
    const index = chosen[i]
    const id = order[index]
    const base = cardById(id)
    const reversed = !!revs[index]
    const lens = lensOf(pos)
    return {
      i,
      index,
      id: base.id,
      positionKey: pos.key,
      positionLabel: pos.label,
      positionAsk: pos.ask,
      lens: lens.label,
      lensNote: lens.note,
      name: base.name,
      en: base.en,
      arcana: base.arcana,
      suit: base.suit,
      suitCn: base.suit ? SUITS[base.suit].cn : '大阿卡纳',
      rank: base.rank || null,
      field: base.field,
      wx: base.wx,
      el: base.el,
      num: base.num,
      label: base.label,
      reversed,
      kwUp: base.kwUp,
      kwRev: base.kwRev,
      kw: reversed ? base.kwRev : base.kwUp,
      meaning: reversed ? base.reversed : base.upright
    }
  })

  const st = tallyCards(cards)
  const record = {
    version: 1,
    question: String(question || '').trim().slice(0, 200),
    date: dateStr,
    at: at || new Date().toISOString(),
    spread: { key: spread.key, label: spread.label, hint: spread.hint, count: spread.count },
    reversals: !!reversals,
    seed: { full: seed, short: seed.slice(0, 8), entropyShort: (entropy || '').slice(0, 8), factor: factor || '' },
    picks: chosen,
    cards,
    structure: {
      majors: st.majors,
      minors: st.minors,
      revCount: st.revCount,
      total: cards.length,
      suits: st.suits.filter((s) => s.count > 0),
      byWx: st.wx,
      dominant: st.suits[0]?.count >= 2 ? { cn: st.suits[0].cn, count: st.suits[0].count, field: st.suits[0].field } : null
    },
    relations: relationsOf(cards, st, spread.key),
    summary: summaryOf(cards, st, spread),
    actions: actionsOf(cards, st, rng),
    verdict: spread.verdict ? verdictOf(cards) : null,
    chartEcho: chartEchoOf(cards, chart),
    gloss: null,
    glossModel: null,
    disclaimer: TAROT_DISCLAIMER
  }
  return record
}

/** 存档键：同一个人 + 同一天 + 同一个问题 = 同一局牌，重问只会取回封存的那一次 */
export function recordKey(personId, dateStr, question) {
  return `${String(personId || 'anon')}--${dateStr}--${G.hashSeed(`${question}|${dateStr}`).toString(36)}`
}

export { TAROT_DISCLAIMER, SPREADS, spreadByKey }
