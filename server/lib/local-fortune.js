import * as G from './ganzhi.js'
import { dayFortune } from './transit.js'

const BAND = (s) => (s >= 72 ? 'high' : s >= 55 ? 'mid' : s >= 42 ? 'low' : 'bad')

const SS_TONE = {
  正官: '规矩与机会同时到位', 七杀: '外部压力把人推着走', 正印: '有荫可乘，宜静中生智',
  偏印: '思路偏冷，容易想多', 食神: '表达与享受都顺', 伤官: '聪明外露，易抢话',
  正财: '现金与实务是今日主题', 偏财: '机会在计划之外', 比肩: '同频竞合，边界要清', 劫财: '分利之争，先守住口袋'
}

const DIM_TEXT = {
  romance: {
    high: ['人缘外显，单身者在聚会、课程或朋友介绍里容易被注意到', '情感流动顺，适合把时间明确留给对方，一次认真的谈话胜过十次寒暄', '魅力值在线，表白、和解、见家长都可安排在今日'],
    mid: ['关系不温不火，先开口的那一句比等待回应更管用', '桃花不显但也不坏，把注意力放在共同完成一件事上，比制造浪漫有效', '情绪容易多想，事实讲清楚就不必再猜'],
    low: ['话到嘴边先停三秒，别把工作上的火气带回家', '亲密关系今日易踩雷，重要沟通改期不吃亏', '情绪低落时做的感情决定，明天多半会后悔'],
    bad: ['情感宫受冲，误会会被放大，今日只做倾听不做结论', '双方都在等对方先低头，谁先让步谁格局大', '不宜摊牌、不宜翻旧账，先把距离拉开一点']
  },
  career: {
    high: ['事业上有力，汇报、争取资源、谈条件都可主动出击', '上级与客户今日更易点头，把最想推进的一件事排在上午', '职责范围有扩大的迹象，接住它，这是后劲'],
    mid: ['常规事务顺利，突破性谈判宜另择时日', '按流程推进不会出错，重点是留下可见的结果', '同事之间的关系比事情本身更值得留意'],
    low: ['推进受阻多来自规则与他人节奏，硬推只会消耗信用', '今日易背锅，重要结论落成文字，别只停在口头', '少说多做，把交付物守好就是成绩'],
    bad: ['事业宫被冲，计划有临时变更的可能，预留缓冲', '不宜越级、不宜签立军令状', '遇到争执先退一步，改日是更划算的选择']
  },
  wealth: {
    high: ['财星得力，收款、结算、谈价都站在有利位置', '进项有惊喜，但记录下来才知道是常态还是偶然', '适合处理钱的事：清账、比价、把订阅砍掉'],
    mid: ['正财平稳，靠既定工作换取的回报会如期到账', '不是生财的日子，而是省钱的日子', '购物先放一放，隔天再看还会想要再买'],
    low: ['破财口子多在情绪消费与人情借支，守住这两处即可', '不宜大额支出、不宜追加投资', '合同里的金额与付款节点，逐字看清'],
    bad: ['财星受克，借贷、担保、代持一类安排今日全部推掉', '钱物易丢，随身物品与付款码多看一眼', '越急越亏，宁可错过一次机会']
  },
  health: {
    high: ['精力充沛，适合安排强度高的运动与用脑工作', '作息守住平时的点，状态能延续到明天', '身体反馈良好，是养习惯的好日子'],
    mid: ['体力中等，久坐与饮水不足是主要变量', '眼睛与颈椎最先抗议，每 50 分钟起身一次', '饮食清淡些，晚间给胃留两小时'],
    low: ['易疲乏，情绪也偏低，把最难的活儿挪出今日', '注意力与体力同时下滑，任务减半、休息加倍', '熬夜的代价今天格外明显，早点收工'],
    bad: ['冲克影响到身体宫，长途驾驶、剧烈对抗性运动都要减量', '小痛别拖，今天适合把拖延的检查约上', '情绪起伏会牵动睡眠，睡前一小时离开屏幕']
  }
}

function dayOrgansWeak() {
  return null
}

function organForChart(chart) {
  const weak = [...G.WX_LIST].sort((a, b) => (chart.wuxingRaw[a] || 0) - (chart.wuxingRaw[b] || 0))[0]
  return G.WX_ORGAN[weak]
}

function pick(list, seed, i) {
  return list[G.hashSeed(String(seed) + i) % list.length]
}

function bandText(dim, score, seed, chart, i) {
  const band = BAND(score)
  const list = DIM_TEXT[dim][band === 'bad' ? 'bad' : band]
  const base = pick(list, seed, i)
  if (dim === 'health' && (band === 'low' || band === 'bad')) {
    return `${base}命局${organForChart(chart)}为薄弱环节，长期留意。`
  }
  return base
}

function summaryOf(chart, f) {
  const s = f.scores
  const head = `${f.ganzhi.day}日，${f.shiShen}主事，${SS_TONE[f.shiShen] || '吉凶平平'}。`
  const role = f.role === '用神' ? '且流日五行正落命中喜用，整体可主动。' : f.role === '忌神' ? '流日五行犯命中所忌，宜守不宜攻。' : '流日于命局不痛不痒，靠自身安排定成败。'
  const best = ['romance', 'career', 'wealth', 'health'].sort((a, b) => s[b] - s[a])[0]
  const worst = ['romance', 'career', 'wealth', 'health'].sort((a, b) => s[a] - s[b])[0]
  const map = { romance: '人缘与感情', career: '事业与学业', wealth: '钱财往来', health: '身体与精力' }
  const tail = `今日${map[best]}最得力（${s[best]}），${map[worst]}最需留心（${s[worst]}）。`
  return head + role + tail
}

function adviceOf(chart, f) {
  const s = f.scores
  const timeHint = f.role === '用神' ? '把最重要的事安排在上午' : '给关键事项留出改期余地'
  const dimHint = s.career >= 70 ? '主动约一次谈资源、谈条件的沟通' : s.career >= 55 ? '先把今日必须交付的东西做完再谈其他' : '今日的推进改成准备，材料做扎实，改日再谈'
  const moneyHint = s.wealth >= 70 ? '顺手把拖延的账单与价格谈判处理掉' : s.wealth < 45 ? '设置一个 24 小时冷静期，超过日常消费额的一律延后决定' : ''
  const loveHint = s.romance >= 70 ? '晚上留出一小时给重要的人，不带手机' : s.romance < 45 ? '晚间避免翻旧账，把沟通限定在事务层面' : ''
  return [`${timeHint}。`, `${dimHint}。`, moneyHint && `${moneyHint}。`, loveHint && `${loveHint}。`, `幸运色${f.lucky.colorName}、数字${f.lucky.numbers.join(' / ')}、方位${f.lucky.direction}，可作今日的锚点。`]
    .filter(Boolean)
    .join('')
}

/** 无 AI 或 AI 返回不合法时使用的本地占位运势：字段齐全、语气统一、可复现 */
export function localDailyFortune(chart, dateStr) {
  const f = dayFortune(chart, dateStr)
  const seed = `${chart.chartKey}|${dateStr}`
  const dims = {}
  const labels = { romance: '桃花', career: '事业', wealth: '财运', health: '健康' }
  Object.keys(labels).forEach((k, i) => {
    dims[k] = {
      key: k,
      label: labels[k],
      score: f.scores[k],
      stars: G.todayScoreOf(f.scores[k]),
      level: G.dimensionLevelOf(f.scores[k]),
      text: bandText(k, f.scores[k], seed, chart, i)
    }
  })
  return {
    version: 2,
    source: 'local',
    model: '本地命理规则引擎',
    personId: chart.personId,
    chartKey: chart.chartKey,
    date: dateStr,
    generatedAt: new Date().toISOString(),
    pillars: chart.pillars.map((p) => p.ganZhi).join(' '),
    dayMaster: chart.dayMaster.name,
    yongShen: chart.yongShen.xi,
    shiShen: f.shiShen,
    role: f.role,
    ganzhi: f.ganzhi,
    overall: {
      score: f.scores.overall,
      stars: G.todayScoreOf(f.scores.overall),
      todayScore: G.todayScoreOf(f.scores.overall),
      level: G.todayLevelOf(f.scores.overall),
      summary: summaryOf(chart, f)
    },
    dims,
    lucky: f.lucky,
    almanac: f.almanac,
    actions: f.actions,
    advice: adviceOf(chart, f),
    relations: f.relations.slice(0, 6),
    daYun: f.daYun
  }
}

export function monthScores(chart, year, month) {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const list = []
  for (let d = 1; d <= days; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const f = dayFortune(chart, dateStr)
    list.push({
      date: dateStr,
      weekday: f.almanac.weekday,
      lunar: f.almanac.lunarText.replace(/^.*年/, ''),
      ganzhi: f.ganzhi.day,
      score: f.scores.overall,
      band: f.scores.level,
      dims: { romance: f.scores.romance, career: f.scores.career, wealth: f.scores.wealth, health: f.scores.health },
      shiShen: f.shiShen,
      role: f.role,
      yi: f.actions.yi.slice(0, 2),
      ji: f.actions.ji.slice(0, 2),
      tag: f.relations.filter((r) => ['六冲', '六合', '三合', '天乙贵人', '空亡'].includes(r.kind)).map((r) => r.kind)
    })
  }
  return list
}

export function localMonthFortune(chart, year, month) {
  const days = monthScores(chart, year, month)
  const avg = Math.round(days.reduce((a, d) => a + d.score, 0) / days.length)
  const weeks = []
  for (let i = 0; i < days.length; i += 7) {
    const slice = days.slice(i, i + 7)
    const score = Math.round(slice.reduce((a, d) => a + d.score, 0) / slice.length)
    weeks.push({
      index: weeks.length + 1,
      range: `${slice[0].date.slice(8)}—${slice[slice.length - 1].date.slice(8)} 日`,
      score,
      level: G.levelOf(score),
      best: slice.reduce((a, b) => (b.score > a.score ? b : a)).date,
      worst: slice.reduce((a, b) => (b.score < a.score ? b : a)).date,
      summary: `${G.levelOf(score)}。本周最高 ${slice.reduce((a, b) => (b.score > a.score ? b : a)).score} 分（${slice.reduce((a, b) => (b.score > a.score ? b : a)).date.slice(5)}），最低 ${slice.reduce((a, b) => (b.score < a.score ? b : a)).score} 分（${slice.reduce((a, b) => (b.score < a.score ? b : a)).date.slice(5)}），${score >= 65 ? '可安排推进与谈判' : score >= 52 ? '按部就班即可' : '以整理、复盘、养精为主'}。`
    })
  }
  const sorted = [...days].sort((a, b) => b.score - a.score)
  const keyDays = [...sorted.slice(0, 3), ...sorted.slice(-2)].map((d) => ({ date: d.date, score: d.score, note: d.ganzhi + ' ' + d.shiShen }))
  const first = weeks[0] ? weeks[0].score : avg
  const last = weeks.length ? weeks[weeks.length - 1].score : avg
  const shape = last > first + 4 ? '前松后紧，月末发力' : first > last + 4 ? '前半段机会密，月末宜收' : '整月节奏平稳，靠执行拉开差距'
  return {
    version: 1,
    source: 'local',
    model: '本地命理规则引擎',
    personId: chart.personId,
    chartKey: chart.chartKey,
    year,
    month,
    generatedAt: new Date().toISOString(),
    overview: { score: avg, level: G.levelOf(avg), text: `${year}年${month}月，日主${chart.dayMaster.name}以${chart.yongShen.xi.join('、')}为用，${shape}。全月均值 ${avg} 分，${G.levelOf(avg)}。` },
    weeks,
    days: days.map((d) => ({ ...d, note: `${d.shiShen}主事，${SS_TONE[d.shiShen] || '平顺'}。` })),
    keyDays
  }
}
