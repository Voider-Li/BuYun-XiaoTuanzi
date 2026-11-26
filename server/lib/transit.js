import * as G from './ganzhi.js'
import { dayInfo, ganZhiOfDate } from './chart.js'
import { LunarUtil } from 'lunar-typescript'

const DIM_KEYS = ['romance', 'career', 'wealth', 'health']
const DIM_NAME = { romance: '桃花', career: '事业', wealth: '财运', health: '健康' }

const SHI_SHEN_DIM = {
  正官: { career: 12, romance: 4, wealth: 2, health: -3, overall: 4, tone: '约束与机会并至' },
  七杀: { career: 7, romance: -2, wealth: -1, health: -8, overall: -6, tone: '压力骤增，宜攻坚不宜硬顶' },
  正印: { career: 5, romance: 1, wealth: -1, health: 10, overall: 6, tone: '贵人荫护，宜沉淀学习' },
  偏印: { career: -2, romance: -2, wealth: -3, health: 4, overall: -2, tone: '思路清冷，易生枝节' },
  食神: { career: 3, romance: 7, wealth: 5, health: 6, overall: 5, tone: '表达顺畅，口福人缘俱佳' },
  伤官: { career: -8, romance: 5, wealth: 3, health: -3, overall: -4, tone: '才气外露，谨防口舌' },
  正财: { career: 3, romance: 5, wealth: 12, health: 0, overall: 5, tone: '务实入账，宜谈钱不宜空谈' },
  偏财: { career: 1, romance: 7, wealth: 10, health: -1, overall: 4, tone: '活络生财，机会在台面之外' },
  比肩: { career: 4, romance: -5, wealth: -6, health: 1, overall: 0, tone: '同辈竞合，分利之象' },
  劫财: { career: 1, romance: -8, wealth: -11, health: -3, overall: -5, tone: '争夺明显，忌借贷担保' }
}

const PILLAR_MEANING = ['祖上与早年、外部形象', '父母师长、事业宫与提纲', '配偶与自身、亲密关系', '子女、晚辈与事业归宿']

function wxRole(chart, wx) {
  if (chart.yongShen.xi.includes(wx)) return '用神'
  if (chart.yongShen.ji.includes(wx)) return '忌神'
  return '闲神'
}

/** 流日干支与命局的作用关系 */
export function transitRelations(chart, dateStr) {
  const gz = ganZhiOfDate(dateStr)
  const dayGan = chart.dayMaster.gan
  const fGan = gz.day[0]
  const fZhi = gz.day[1]
  const fWx = G.GAN_WX[fGan]
  const zhis = chart.pillars.map((p) => p.zhi)
  const relations = []

  const role = wxRole(chart, fWx)
  if (role === '用神') relations.push({ kind: '五行', text: `流日天干${fGan}（${fWx}）落命中用神`, weight: 10 })
  else if (role === '忌神') relations.push({ kind: '五行', text: `流日天干${fGan}（${fWx}）为命中忌神`, weight: -10 })
  else {
    const shengUse = G.WX_SHENG[fWx]
    if (chart.yongShen.xi.includes(shengUse)) relations.push({ kind: '五行', text: `流日${fWx}生助用神${shengUse}，间接得力`, weight: 4 })
    else if (G.WX_KE[fWx] && chart.yongShen.xi.includes(G.WX_KE[fWx])) relations.push({ kind: '五行', text: `流日${fWx}克用神${G.WX_KE[fWx]}，好事需多费等一步`, weight: -5 })
    else relations.push({ kind: '五行', text: `流日${fWx}于命局为闲神，吉凶不显`, weight: 1 })
  }

  const ss = G.shiShen(dayGan, fGan)
  relations.push({ kind: '十神', text: `今日${ss}透干主事`, weight: 0, shiShen: ss })

  if (G.GAN_HE[dayGan] === fGan) relations.push({ kind: '天干', text: `流日${fGan}与日主${dayGan}天干五合，主牵引、合作与情感纠缠`, weight: 6 })
  if (G.GAN_CHONG[dayGan] === fGan) relations.push({ kind: '天干', text: `流日${fGan}冲日主${dayGan}，主正面冲突与临时变卦`, weight: -7 })

  zhis.forEach((z, i) => {
    const rel = G.zhiRelation(fZhi, z)
    rel.forEach((r) => {
      const base = r === '六冲' ? -6 : r === '六合' ? 3 : r === '三刑' || r === '相刑' ? -3 : r === '六害' ? -3 : r === '伏吟' ? -1 : 0
      const posFactor = i === 2 ? 1.6 : i === 1 ? 1.2 : i === 0 ? 1 : 0.8
      relations.push({
        kind: r,
        pillar: chart.pillars[i].label,
        dim: i === 0 ? 'romance' : i === 1 ? 'career' : i === 2 ? 'romance' : 'health',
        text: `流日${fZhi}${r}命局${chart.pillars[i].label}（${z}），应在${PILLAR_MEANING[i]}`,
        weight: +(base * posFactor).toFixed(1)
      })
    })
  })

  const ju = G.sanHeJu([...zhis, fZhi]).filter((j) => j.owned.includes(fZhi))
  ju.forEach((j) => {
    const isXi = chart.yongShen.xi.includes(j.wx)
    relations.push({
      kind: '三合',
      text: `流日${fZhi}与命局${j.owned.filter((z) => z !== fZhi).join('、')}拱成${j.wx}局${j.full ? '（全）' : '（半合）'}`,
      weight: isXi ? (j.full ? 8 : 5) : -3
    })
  })

  const taoHuaDays = [chart.pillars[0].zhi, chart.pillars[2].zhi].map((b) => G.TAO_HUA[b]).filter(Boolean)
  if (taoHuaDays.includes(fZhi)) relations.push({ kind: '神煞', text: `流日${fZhi}踩中命中桃花，人缘与情感被放大`, weight: 0, dim: 'romance', romance: 11 })
  const yiMa = [chart.pillars[0].zhi, chart.pillars[2].zhi].map((b) => G.YI_MA[b]).filter(Boolean)
  if (yiMa.includes(fZhi)) relations.push({ kind: '神煞', text: `流日${fZhi}为驿马，主出行、迁移与消息`, weight: 1, career: 4 })
  if ((G.TIAN_YI[dayGan] || []).includes(fZhi)) relations.push({ kind: '神煞', text: `流日${fZhi}是天乙贵人，关键时刻有人搭话`, weight: 6 })
  if (G.WEN_CHANG[dayGan] === fZhi) relations.push({ kind: '神煞', text: `流日${fZhi}临文昌，利文书、考试与表达`, weight: 4, career: 4 })

  const kong = G.xunKong(gz.day)
  if (kong.includes(fZhi)) relations.push({ kind: '空亡', text: `流日${gz.day}旬空${kong}，口头承诺易落空`, weight: -3 })

  const nayinWx = (LunarUtil.NAYIN[gz.day] || '').slice(-1)
  const selfNaYinWx = (LunarUtil.NAYIN[chart.pillars[0].ganZhi] || '').slice(-1)
  if (nayinWx && selfNaYinWx) {
    if (G.WX_SHENG[nayinWx] === selfNaYinWx) relations.push({ kind: '纳音', text: `流日纳音${LunarUtil.NAYIN[gz.day]}生年命${LunarUtil.NAYIN[chart.pillars[0].ganZhi]}`, weight: 3 })
    else if (G.WX_KE[nayinWx] && G.WX_KE[nayinWx] === selfNaYinWx) relations.push({ kind: '纳音', text: `流日纳音${LunarUtil.NAYIN[gz.day]}克年命${LunarUtil.NAYIN[chart.pillars[0].ganZhi]}`, weight: -3 })
  }

  return { gz, fGan, fZhi, fWx, shiShen: ss, role, relations }
}

function almanacEffects(chart, almanac) {
  const effects = []
  const myYearZhi = chart.pillars[0].zhi
  if (G.CHONG[myYearZhi] === almanac.ganzhi.year[1]) {
    // 年支与流年支冲，力度较小，忽略单日
  }
  if (G.CHONG[myYearZhi] === almanac.ganZhiDay[1]) {
    effects.push({ text: `当日${almanac.ganZhiDay}冲本命年支${myYearZhi}，出行与争执让一步`, delta: { overall: -5, health: -4 } })
  }
  const jiText = almanac.ji.join('')
  if (jiText.includes('诸事不宜')) effects.push({ text: '黄历注诸事不宜，只守不攻', delta: { overall: -5 } })
  if (almanac.yi.length >= 5) effects.push({ text: '黄历宜事颇多，可主动推进一件', delta: { overall: 2 } })
  return effects
}

export function currentDaYun(chart, dateStr) {
  const year = Number(dateStr.split('-')[0])
  if (!chart.daYun || !chart.daYun.length) return null
  return chart.daYun.find((d) => year >= d.startYear && year < d.endYear) || chart.daYun[chart.daYun.length - 1]
}

export function dayFortune(chart, dateStr) {
  const almanac = dayInfo(dateStr)
  const t = transitRelations(chart, dateStr)
  const yun = currentDaYun(chart, dateStr)
  const seeds = { overall: 58, romance: 55, career: 55, wealth: 55, health: 55 }
  const notes = []

  t.relations.forEach((r) => {
    if (r.weight) seeds.overall += r.weight
    DIM_KEYS.forEach((d) => {
      if (r[d]) seeds[d] += r[d]
    })
    if (r.dim && r.weight) seeds[r.dim] += r.weight * 1.1
  })

  const ss = SHI_SHEN_DIM[t.shiShen] || {}
  DIM_KEYS.forEach((d) => {
    if (ss[d]) seeds[d] += ss[d]
  })
  seeds.overall += ss.overall || 0
  notes.push(ss.tone || '')

  if (yun) {
    const yunGanWx = G.GAN_WX[yun.gan]
    const role = wxRole(chart, yunGanWx)
    if (role === '用神') {
      seeds.overall += 5
      DIM_KEYS.forEach((d) => (seeds[d] += 3))
      notes.push(`现行${yun.ganZhi}大运，${yun.ganShiShen}当权且为喜用，全年底色偏顺`)
    } else if (role === '忌神') {
      seeds.overall -= 5
      DIM_KEYS.forEach((d) => (seeds[d] -= 3))
      notes.push(`现行${yun.ganZhi}大运为忌，${yun.ganShiShen}扰局，进度需打折`)
    } else {
      notes.push(`现行${yun.ganZhi}大运，${yun.ganShiShen}主事`)
    }
  }

  almanacEffects(chart, almanac).forEach((e) => {
    if (e.delta.overall) seeds.overall += e.delta.overall
    DIM_KEYS.forEach((d) => {
      if (e.delta[d]) seeds[d] += e.delta[d]
    })
    notes.push(e.text)
  })

  const scores = {}
  DIM_KEYS.forEach((d) => {
    scores[d] = Math.round(G.clamp(seeds[d], 18, 97))
  })
  const ruleOverall = G.clamp(seeds.overall, 18, 97)
  scores.overall = Math.round(G.clamp(0.4 * ruleOverall + 0.16 * scores.romance + 0.2 * scores.career + 0.14 * scores.wealth + 0.1 * scores.health, 18, 97))
  scores.stars = G.starOf(scores.overall)
  scores.level = G.levelOf(scores.overall)

  const lucky = luckyOf(chart, t, almanac)
  const actions = actionsOf(chart, t, almanac, scores)

  return {
    date: dateStr,
    ganzhi: t.gz,
    ganZhiDay: almanac.ganZhiDay,
    dayGan: t.fGan,
    dayZhi: t.fZhi,
    dayWx: t.fWx,
    shiShen: t.shiShen,
    role: t.role,
    relations: t.relations,
    daYun: yun ? { ganZhi: yun.ganZhi, startAge: yun.startAge, ganShiShen: yun.ganShiShen } : null,
    almanac,
    scores,
    lucky,
    actions,
    notes: notes.filter(Boolean)
  }
}

function luckyOf(chart, t, almanac) {
  const xiList = chart.yongShen.xi
  let wx = xiList.includes(t.fWx) ? t.fWx : xiList[0] || G.GAN_WX[chart.dayMaster.gan]
  if (!G.WX_COLOR[wx]) wx = G.WX_SHENG[G.GAN_WX[chart.dayMaster.gan]]
  const idx = G.GAN.indexOf(t.fGan)
  const extra = ((idx + G.ZHI.indexOf(t.fZhi) + 3) % 9) + 1
  const color = G.WX_COLOR[wx]
  const secondWx = xiList.find((w) => w !== wx)
  return {
    wx,
    colorName: color.name,
    colorHex: color.hex,
    altColorName: secondWx ? G.WX_COLOR[secondWx].name : '',
    altColorHex: secondWx ? G.WX_COLOR[secondWx].hex : [],
    numbers: [...new Set([...G.WX_NUMBER[wx], extra])].slice(0, 3),
    direction: G.WX_DIRECTION[wx],
    altDirection: almanac.caiWei,
    reason: `以${wx}为用，取${G.WX_DIRECTION[wx]}与${color.name}为今日助力`
  }
}

const ACTIVITY_POOL = {
  正官: { yi: ['述职汇报', '正式面谈', '签订合同', '梳理流程'], ji: ['迟到早退', '越级表态'] },
  七杀: { yi: ['攻克难题', '了断旧账', '限时冲刺'], ji: ['逞口舌之快', '正面硬顶'] },
  正印: { yi: ['拜会长辈', '报考求学', '整理资料', '休整身体'], ji: ['临时起意投资', '熬夜'] },
  偏印: { yi: ['独立研究', '学一门新工具', '复盘旧项目'], ji: ['多人协作赶工', '轻信小道消息'] },
  食神: { yi: ['提案表达', '聚会宴请', '创作输出', '约会让关系升温'], ji: ['过度承诺', '暴饮暴食'] },
  伤官: { yi: ['创意发散', '内容发布', '提改进意见'], ji: ['顶撞上级', '公开拆台', '签约'] },
  正财: { yi: ['收款结算', '谈定价格', '置办实用物品'], ji: ['铺张预付', '模糊账目'] },
  偏财: { yi: ['拓展客户', '机会研判', '礼尚往来'], ji: ['重仓豪赌', '借钱给人'] },
  比肩: { yi: ['团队协作', '同业交流', '体能训练'], ji: ['合伙分利不清', '攀比较劲'] },
  劫财: { yi: ['清理冗余开支', '设好止损线'], ji: ['借贷担保', '拼单凑热闹', '财务外借'] }
}

function actionsOf(chart, t, almanac, scores) {
  const pool = ACTIVITY_POOL[t.shiShen] || ACTIVITY_POOL.比肩
  const yi = [...pool.yi]
  const ji = [...pool.ji]

  if (t.relations.some((r) => r.kind === '六冲' && r.pillar === '日柱')) ji.push('感情摊牌')
  if (t.relations.some((r) => r.kind === '六合' && r.pillar === '日柱')) yi.push('修复一段关系')
  if (t.relations.some((r) => r.kind === '三合')) yi.push('拉人合伙办事')
  if (t.relations.some((r) => r.text.includes('驿马'))) yi.push('短途出行', '推进异地事务')
  if (t.relations.some((r) => r.text.includes('天乙贵人'))) yi.push('找人引荐')
  if (t.relations.some((r) => r.kind === '空亡')) ji.push('口头约定')
  if (scores.health < 45) ji.push('久坐硬撑')
  if (scores.career >= 72) yi.push('争取资源')
  if (t.relations.some((r) => r.text.includes('文昌'))) yi.push('写方案与投稿')
  if (t.shiShen === '七杀' || t.shiShen === '伤官') yi.push('把意见写成文字再发')

  const seed = `${chart.chartKey}-${t.gz.day}`
  return {
    yi: G.pickSeeded([...new Set(yi)], seed + 'yi', 5),
    ji: G.pickSeeded([...new Set(ji)], seed + 'ji', 4)
  }
}

export { DIM_KEYS, DIM_NAME }
