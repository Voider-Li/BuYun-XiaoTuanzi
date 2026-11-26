import * as G from './ganzhi.js'
import { dayFortune } from './transit.js'
import { LunarUtil } from 'lunar-typescript'

const SS_ROLE = {
  正官: '愿意被对方约束，也愿意给对方面子',
  七杀: '既被对方推着走，又忍不住想反抗',
  正印: '在对方面前能被托住，习惯接受照顾',
  偏印: '彼此能聊冷门话题，但都需要独处空间',
  食神: '在一起时松弛，愿意分享好吃的与好玩的',
  伤官: '互相激发表达欲，也容易互相挑刺',
  正财: '把对方当成要认真经营的自己人',
  偏财: '相处大方，舍得给，也期待惊喜',
  比肩: '像战友，谁也不服谁但谁也不离开',
  劫财: '吸引力强，偏偏最容易在钱与面子上较劲'
}

function relScore(a, b) {
  const zhiRel = G.zhiRelation(a.pillars[2].zhi, b.pillars[2].zhi)
  return zhiRel
}

function zhiPairScore(za, zb) {
  if (G.CHONG[za] === zb) return { delta: -16, text: `日支${za}与${zb}相冲，相处摩擦来自本能节奏不同` }
  if (G.LIU_HE[za] === zb) {
    const wx = G.LIU_HE_WX[[za, zb].sort().join('')] || G.LIU_HE_WX[za + zb]
    return { delta: 14, text: `日支${za}${zb}六合化${wx || ''}，默契天生，越处越顺` }
  }
  if (G.HAI[za] === zb) return { delta: -9, text: `日支相害，误会多来自第三人与传话` }
  if (G.sanHeJu([za, zb]).length) return { delta: 11, text: `日支拱三合局，目标一致时合力很强` }
  for (const g of G.SAN_XING) if (g.includes(za) && g.includes(zb)) return { delta: -8, text: '日支带三刑，争执容易升级成翻旧账' }
  if (za === zb) return { delta: 2, text: '日支同气，彼此像照镜子，优点缺点都眼熟' }
  return { delta: 0, text: '日支无冲无合，关系靠经营而非本能' }
}

function shengxiaoScore(a, b) {
  const za = a.pillars[0].zhi
  const zb = b.pillars[0].zhi
  const sx = `${a.shengXiao}与${b.shengXiao}`
  if (G.LIU_HE[za] === zb) return { delta: 9, text: `生肖${sx}六合，长辈缘与外界评价都加分` }
  if (G.sanHeJu([za, zb]).length) return { delta: 7, text: `生肖${sx}三合，志趣与朋友圈易重叠` }
  if (G.CHONG[za] === zb) return { delta: -10, text: `生肖${sx}相冲，生活安排上常有拉扯` }
  if (G.HAI[za] === zb) return { delta: -6, text: `生肖${sx}相害，小事易被说大` }
  return { delta: 1, text: `生肖${sx}平常，不构成助力也不构成阻力` }
}

function naYinScore(a, b) {
  const na = LunarUtil.NAYIN[a.pillars[0].ganZhi] || ''
  const nb = LunarUtil.NAYIN[b.pillars[0].ganZhi] || ''
  const wa = na.slice(-1)
  const wb = nb.slice(-1)
  if (!wa || !wb) return { delta: 0, text: '年命纳音暂不参评' }
  if (wa === wb) return { delta: 4, text: `年命纳音同属${wa}，${na}与${nb}气味相投` }
  if (G.WX_SHENG[wa] === wb) return { delta: 6, text: `我命${na}生彼命${nb}，付出多但不心疼` }
  if (G.WX_SHENG[wb] === wa) return { delta: 6, text: `彼命${nb}生我命${na}，被照顾的一方更稳` }
  if (G.WX_KE[wa] === wb) return { delta: -5, text: `我命${na}克彼命${nb}，主导权之争是长期课题` }
  if (G.WX_KE[wb] === wa) return { delta: -5, text: `彼命${nb}克我命${na}，一方让步关系才成立` }
  return { delta: 0, text: `纳音${na}与${nb}，各走各路也能并行` }
}

function wxPairScore(a, b) {
  const wa = G.GAN_WX[a.dayMaster.gan]
  const wb = G.GAN_WX[b.dayMaster.gan]
  const rel = G.wxRelation(wa, wb)
  const map = { 同我: { delta: 3, text: `日主同属${wa}，像同类，理解不需解释` }, 我生: { delta: 5, text: `我方${wa}生彼方${wb}，天然愿意付出` }, 生我: { delta: 5, text: `彼方${wb}生我方${wa}，被滋养的关系更耐久` }, 我克: { delta: 0, text: `我方${wa}克彼方${wb}，控制与责任同时到来` }, 克我: { delta: -2, text: `彼方${wb}克我方${wa}，有约束感也有安全感` } }
  return map[rel] || { delta: 0, text: '日主五行无直接生克' }
}

export function synastry(chartA, chartB) {
  const items = []
  const add = (key, label, score) => {
    items.push(score)
    return score
  }

  const sx = add('sx', '年命生肖', shengxiaoScore(chartA, chartB))
  const ny = add('ny', '纳音年命', naYinScore(chartA, chartB))
  const zx = add('zx', '日支亲密', zhiPairScore(chartA.pillars[2].zhi, chartB.pillars[2].zhi))
  const wx = add('wx', '日主五行', wxPairScore(chartA, chartB))

  const ssAB = G.shiShen(chartB.dayMaster.gan, chartA.dayMaster.gan)
  const ssBA = G.shiShen(chartA.dayMaster.gan, chartB.dayMaster.gan)
  const heGan = G.GAN_HE[chartA.dayMaster.gan] === chartB.dayMaster.gan
  const chongGan = G.GAN_CHONG[chartA.dayMaster.gan] === chartB.dayMaster.gan

  const huBuA = chartA.yongShen.xi.some((w) => (chartB.wuxingRaw[w] || 0) >= 1.2)
  const huBuB = chartB.yongShen.xi.some((w) => (chartA.wuxingRaw[w] || 0) >= 1.2)
  const taoHuaHit = [chartA.pillars[0].zhi, chartA.pillars[2].zhi]
    .map((z) => G.TAO_HUA[z])
    .filter(Boolean)
    .includes(chartB.pillars[2].zhi)

  const dims = [
    { key: 'fate', label: '缘分基础', base: 60, delta: sx.delta + ny.delta + (heGan ? 8 : 0), note: `${sx.text}；${ny.text}${heGan ? `；日干${chartA.dayMaster.gan}${chartB.dayMaster.gan}天干五合，一见如故` : ''}` },
    { key: 'char', label: '性格契合', base: 58, delta: wx.delta + (chartA.dayMaster.yinYang === chartB.dayMaster.yinYang ? -2 : 5) + (huBuA ? 5 : 0) + (huBuB ? 5 : 0), note: `${wx.text}；${huBuA ? 'A 的喜用之神在 B 命中有气，B 能补 A 的短板' : 'B 对 A 的喜用助力有限'}${huBuB ? '，A 亦能补 B' : ''}` },
    { key: 'comm', label: '沟通风格', base: 56, delta: (chongGan ? -10 : 0) + (ssAB === ssBA ? 4 : -2) + (['食神', '伤官', '正印', '偏印'].includes(ssAB) ? 5 : 0), note: `A 视 B 为${ssAB}（${SS_ROLE[ssAB] || ''}），B 视 A 为${ssBA}（${SS_ROLE[ssBA] || ''}）${chongGan ? '；日干相冲，讨论易变辩论' : ''}` },
    { key: 'value', label: '价值观', base: 56, delta: zx.delta * 0.4 + (['正官', '正财', '正印'].includes(ssAB) ? 6 : 0) + (['七杀', '劫财', '伤官'].includes(ssAB) ? -6 : 0), note: `以${ssAB}相处，责任分配是价值共识的核心；${zx.text}` },
    { key: 'intimate', label: '亲密相处', base: 54, delta: zx.delta + (taoHuaHit ? 7 : 0), note: `${zx.text}${taoHuaHit ? '；B 的日支正踩在 A 的桃花位上，吸引力难装看不见' : ''}` }
  ].map((d) => ({ ...d, score: Math.round(G.clamp(d.base + d.delta, 20, 97)) }))

  const total = Math.round(dims.reduce((a, d) => a + d.score, 0) / dims.length)
  const level = total >= 85 ? '天作之合' : total >= 74 ? '相得益彰' : total >= 62 ? '可调和之美' : total >= 50 ? '磨合之路' : '逆流而上'
  const jiZhong = [...chartA.yongShen.xi, ...chartB.yongShen.xi]

  return {
    score: total,
    level,
    stars: G.starOf(total),
    dims,
    role: { aSeesB: ssAB, bSeesA: ssBA, aSeesBText: SS_ROLE[ssAB] || '', bSeesAText: SS_ROLE[ssBA] || '' },
    signals: { ganHe: heGan, ganChong: chongGan, zhiRel: relScore(chartA, chartB), huBuA, huBuB },
    notes: items.map((i) => i.text),
    sharedYongShen: [...new Set(jiZhong)]
  }
}

/** 未来 n 天合盘评分：取两人当日分差值加权 */
export function synastryDays(chartA, chartB, startDate, n = 8) {
  const out = []
  for (let i = 0; i < n; i++) {
    const [y, m, d] = startDate.split('-').map(Number)
    const dt = new Date(Date.UTC(y, m - 1, d + i))
    const dateStr = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
    const fa = dayFortune(chartA, dateStr)
    const fb = dayFortune(chartB, dateStr)
    const same = fa.ganzhi.day
    const bothXi = fa.role === '用神' && fb.role === '用神'
    const bothJi = fa.role === '忌神' && fb.role === '忌神'
    const base = (fa.scores.overall + fb.scores.overall) / 2
    const intimacy = (fa.scores.romance + fb.scores.romance) / 2
    let score = base * 0.62 + intimacy * 0.38 + (bothXi ? 5 : 0) - (bothJi ? 5 : 0)
    if (G.CHONG[fa.dayZhi] === fb.dayZhi) score -= 2
    out.push({
      date: dateStr,
      weekday: fa.almanac.weekdayCn,
      ganzhi: same,
      lunar: fa.almanac.lunarText,
      score: Math.round(G.clamp(score, 20, 97)),
      a: fa.scores.overall,
      b: fb.scores.overall,
      shiShen: fa.shiShen,
      tag: bothXi ? '同喜' : bothJi ? '同忌' : ''
    })
  }
  return out
}
