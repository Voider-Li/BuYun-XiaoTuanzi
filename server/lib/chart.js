import { Solar, Lunar, LunarUtil } from 'lunar-typescript'
import * as G from './ganzhi.js'
import { toTrueSolarTime, solarFromInput, validateLunarDate, validateClock, parseDate } from './astro.js'

const GAN_NAME = { 甲: '甲木', 乙: '乙木', 丙: '丙火', 丁: '丁火', 戊: '戊土', 己: '己土', 庚: '庚金', 辛: '辛金', 壬: '壬水', 癸: '癸水' }
const ZHI_NAME = { 子: '子水', 丑: '丑土', 寅: '寅木', 卯: '卯木', 辰: '辰土', 巳: '巳火', 午: '午火', 未: '未土', 申: '申金', 酉: '酉金', 戌: '戌土', 亥: '亥水' }
const PILLAR_LABEL = ['年柱', '月柱', '日柱', '时柱']
const PILLAR_WEIGHT = [12, 45, 22, 16]
const GAN_WEIGHT = [8, 8, 0, 8]

const XINGZUO = [
  [1, 20, '水瓶座'], [2, 19, '双鱼座'], [3, 21, '白羊座'], [4, 20, '金牛座'], [5, 21, '双子座'], [6, 22, '巨蟹座'],
  [7, 23, '狮子座'], [8, 23, '处女座'], [9, 23, '天秤座'], [10, 24, '天蝎座'], [11, 22, '射手座'], [12, 22, '摩羯座']
]

export function xingZuoOf(month, day) {
  for (let i = XINGZUO.length - 1; i >= 0; i--) {
    const [m, d, name] = XINGZUO[i]
    if (month > m || (month === m && day >= d)) return name
  }
  return '摩羯座'
}

/** 把档案里的出生日期统一换算成公历，并做真太阳时校正 */
export function resolveSolar(person, options = {}) {
  const central = typeof options.centralMeridian === 'number' ? options.centralMeridian : 120
  const sect = options.sect === 1 ? 1 : 2
  const b = person.birth || {}
  const timeKnown = person.birthTimeKnown !== false
  const hour = timeKnown ? (b.hour ?? 0) : 12
  const minute = timeKnown ? (b.minute ?? 0) : 0
  validateClock(hour, minute)
  let solar
  const notes = []
  if (!timeKnown) notes.push('出生时间不确定，按午时 12:00 占位排盘')
  if (person.calendarType === 'lunar') {
    const lm = person.leapMonth ? -Math.abs(b.month) : b.month
    validateLunarDate(b.year, lm, b.day)
    const lunar = Lunar.fromYmdHms(b.year, lm, b.day, hour, minute, 0)
    solar = lunar.getSolar()
    notes.push(`农历${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}${person.leapMonth ? '（闰月）' : ''}`)
  } else {
    solar = solarFromInput({ year: b.year, month: b.month, day: b.day, hour, minute })
  }
  let raw = { year: solar.getYear(), month: solar.getMonth(), day: solar.getDay(), hour: solar.getHour(), minute: solar.getMinute() }
  const corrected = toTrueSolarTime(raw, typeof person.longitude === 'number' ? person.longitude : null, central)
  const used = corrected.applied ? {
    year: corrected.year, month: corrected.month, day: corrected.day, hour: corrected.hour, minute: corrected.minute
  } : raw
  if (corrected.applied) {
    notes.push(`真太阳时校正 ${corrected.totalMinutes > 0 ? '+' : ''}${corrected.totalMinutes} 分钟（经度 ${corrected.longitudeOffset > 0 ? '+' : ''}${corrected.longitudeOffset}，均时差 ${corrected.eot > 0 ? '+' : ''}${corrected.eot}）`)
  }
  return {
    solar: Solar.fromYmdHms(used.year, used.month, used.day, used.hour, used.minute, 0),
    input: raw,
    used,
    corrected,
    sect,
    notes
  }
}

function pillarData(gan, zhi, dayGan, label, index, ec) {
  const hideGan = G.ZHI_HIDE[zhi] || []
  return {
    label,
    gan,
    zhi,
    ganZhi: gan + zhi,
    ganWx: G.GAN_WX[gan],
    zhiWx: G.ZHI_WX[zhi],
    ganName: GAN_NAME[gan],
    zhiName: ZHI_NAME[zhi],
    shiShenGan: index === 2 ? '日主' : G.shiShen(dayGan, gan),
    shiShenZhi: hideGan.map((h) => G.shiShen(dayGan, h)),
    hideGan,
    hideGanDetail: hideGan.map((h, i) => ({
      gan: h,
      wx: G.GAN_WX[h],
      weight: G.HIDE_WEIGHT[i] || 0.2,
      shiShen: G.shiShen(dayGan, h)
    })),
    naYin: LunarUtil.NAYIN[gan + zhi] || '',
    changSheng: G.changSheng(dayGan, zhi),
    xun: PILLAR_LABEL[index] ? undefined : undefined,
    xunKong: G.xunKong(gan + zhi)
  }
}

function computeStrength(dayGan, pillars, monthZhi, zhis) {
  let total = 0
  let max = 0
  const detail = []
  const stateOf = G.changSheng(dayGan, monthZhi)
  const monthStateStrong = G.isStrongState(stateOf)
  const rel2score = { 比肩: 1, 劫财: 0.85, 正印: 0.9, 偏印: 0.9, 食神: -0.7, 伤官: -0.7, 正财: -0.8, 偏财: -0.8, 正官: -1, 七杀: -1 }

  pillars.forEach((p, i) => {
    if (i === 2) return
    const w = GAN_WEIGHT[i]
    max += w
    const ss = G.shiShen(dayGan, p.gan)
    total += w * (rel2score[ss] || 0)
    if (w) detail.push(`${p.gan}透${ss}，${(rel2score[ss] || 0) > 0 ? '帮扶' : '耗泄'}日主`)
  })

  pillars.forEach((p, i) => {
    const base = PILLAR_WEIGHT[i]
    p.hideGanDetail.forEach((h, k) => {
      const w = base * h.weight
      max += w
      const ss = G.shiShen(dayGan, h.gan)
      total += w * (rel2score[ss] || 0)
    })
  })

  let rootBonus = 0
  const roots = []
  pillars.forEach((p, i) => {
    if (i === 2 && false) return
    const main = p.hideGan[0]
    if (G.GAN_WX[main] === G.GAN_WX[dayGan]) {
      roots.push(`${p.zhi}（${GAN_NAME[main]}本气）`)
      rootBonus += i === 1 ? 8 : 5
    } else if (G.WX_SHENG[G.GAN_WX[main]] === G.GAN_WX[dayGan]) {
      roots.push(`${p.zhi}（${GAN_NAME[main]}印根）`)
      rootBonus += i === 1 ? 5 : 3
    }
  })
  rootBonus = Math.min(rootBonus, 16)
  total += rootBonus
  max += 16

  const clashed = []
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (G.CHONG[zhis[i]] === zhis[j]) clashed.push(`${PILLAR_LABEL[i]}${zhis[i]}冲${PILLAR_LABEL[j]}${zhis[j]}`)
    }
  }
  if (clashed.includes(`月柱${zhis[1]}冲`) || clashed.some((c) => c.includes('日柱'))) total -= 6
  if (clashed.length) detail.push(`命带冲：${clashed.join('；')}`)

  const score = Math.round(G.clamp(50 + (total / (max || 1)) * 50))
  let level
  if (score >= 66) level = '身强'
  else if (score >= 56) level = '偏旺'
  else if (score >= 46) level = '中和'
  else if (score >= 36) level = '偏弱'
  else level = '身弱'

  const terms = []
  terms.push(`日主${GAN_NAME[dayGan]}生于${monthZhi}月，处${stateOf}之地，${monthStateStrong ? '得令' : '失令'}`)
  const bangFu = detail.filter((d) => d.includes('帮扶')).length
  if (bangFu) terms.push(`天干${bangFu}处帮扶`)
  if (roots.length) terms.push(`通根于${roots.join('、')}`)
  else terms.push('四支无根，日主飘泊')

  return { score, level, detail: terms, monthState: stateOf, roots, clashed }
}

const GEJU_NAME = {
  正官: '正官格', 七杀: '七杀格', 正印: '正印格', 偏印: '偏印格',
  食神: '食神格', 伤官: '伤官格', 正财: '正财格', 偏财: '偏财格',
  比肩: '建禄格', 劫财: '月刃格'
}

function computeGeJu(dayGan, pillars) {
  const month = pillars[1]
  const reasons = []
  if (G.LU[dayGan] === month.zhi) {
    reasons.push(`月支${month.zhi}为日主${dayGan}临官禄地`)
    return { name: '建禄格', shiShen: '比肩', basis: reasons, special: true }
  }
  if (G.YANG_REN[dayGan] === month.zhi) {
    reasons.push(`月支${month.zhi}为日主${dayGan}羊刃`)
    return { name: '月刃格', shiShen: '劫财', basis: reasons, special: true }
  }
  const touGan = month.hideGanDetail.filter((h) => [pillars[0].gan, pillars[1].gan, pillars[3].gan].includes(h.gan))
  let chosen
  if (touGan.length) {
    chosen = touGan[0]
    reasons.push(`月令${month.zhi}藏${chosen.gan}，透于天干，取以为格`)
  } else {
    chosen = month.hideGanDetail[0]
    reasons.push(`月令${month.zhi}本气${chosen.gan}未透，即取本气为格`)
  }
  const ss = G.shiShen(dayGan, chosen.gan)
  return { name: GEJU_NAME[ss] || `${ss}格`, shiShen: ss, basis: reasons, monthZhi: month.zhi, hiddenGan: chosen.gan }
}

function computeYongShen(dayGan, strength, geJu, monthZhi, pillars) {
  const wx = G.GAN_WX[dayGan]
  const season = G.monthSeason(monthZhi)
  const tiaoHou = { 春: '火', 夏: '水', 秋: '火', 冬: '火' }[season]
  const exists = new Set()
  pillars.forEach((p) => {
    exists.add(p.ganWx)
    p.hideGan.forEach((h) => exists.add(G.GAN_WX[h]))
  })

  const ke = G.WX_KE
  const sheng = G.WX_SHENG
  const 克我 = Object.keys(ke).find((k) => ke[k] === wx)
  const 我克 = ke[wx]
  const 我生 = sheng[wx]
  const 生我 = Object.keys(sheng).find((k) => sheng[k] === wx)

  let xi = []
  let ji = []
  const reasons = []
  if (strength.score >= 56) {
    const candidates = [克我, 我生, 我克].filter((c) => exists.has(c))
    xi = candidates.length ? candidates.slice(0, 2) : [克我, 我生]
    ji = [生我, wx]
    reasons.push(`日主${strength.level}，宜克泄耗以成器，忌再生扶`)
    reasons.push(`取${xi.join('、')}为用，行${xi.join('、')}运顺；${ji.join('、')}为忌`)
  } else if (strength.score <= 45) {
    const candidates = [生我, wx, 我克].filter((c) => exists.has(c))
    xi = candidates.length ? candidates.slice(0, 2) : [生我, wx]
    ji = [克我, 我克, 我生]
    reasons.push(`日主${strength.level}，宜生扶我身，忌再克泄`)
    reasons.push(`取${xi.join('、')}为用，行${xi.join('、')}运得力；${ji.filter((j) => exists.has(j)).join('、') || ji.join('、')}为忌`)
  } else {
    xi = [tiaoHou, 我克]
    ji = strength.score >= 51 ? [生我] : [克我]
    reasons.push('日主强弱大致中和，改从调候取用')
  }
  if (season === '夏' && !xi.includes('水')) {
    xi.push('水')
    reasons.push('夏月火炎土燥，兼取水调候')
  }
  if (season === '冬' && !xi.includes('火')) {
    xi.push('火')
    reasons.push('冬月天寒地冻，专取火暖局')
  }
  xi = [...new Set(xi)].slice(0, 3)
  ji = [...new Set(ji.filter((j) => !xi.includes(j)))].slice(0, 3)
  return { xi, ji, primary: xi[0], tiaoHou, season, reasons, geJuXian: geJu.name }
}

function computeShenSha(dayGan, pillars) {
  const yearZhi = pillars[0].zhi
  const dayZhi = pillars[2].zhi
  const hits = new Map()
  const zhis = pillars.map((p) => p.zhi)
  const add = (name, target, meaning, source) => {
    zhis.forEach((z, i) => {
      if (z !== target) return
      if (!hits.has(name)) hits.set(name, { name, meaning, source, pillars: [], zhi: target })
      const item = hits.get(name)
      if (!item.pillars.includes(PILLAR_LABEL[i])) item.pillars.push(PILLAR_LABEL[i])
    })
  }
  ;[yearZhi, dayZhi].forEach((base, bi) => {
    const src = bi === 0 ? '年支' : '日支'
    if (G.TAO_HUA[base]) add('咸池桃花', G.TAO_HUA[base], '主人缘、情欲与艺术感受力', src)
    if (G.YI_MA[base]) add('驿马', G.YI_MA[base], '主奔波、迁移、外出与变动', src)
    if (G.HUA_GAI[base]) add('华盖', G.HUA_GAI[base], '主孤高、宗教与技艺缘', src)
    if (G.JIANG_XING[base]) add('将星', G.JIANG_XING[base], '主掌权、出众与号召力', src)
    if (G.JIE_SHA[base]) add('劫煞', G.JIE_SHA[base], '主外扰与争夺，宜守不宜贪', src)
    if (G.WANG_SHEN[base]) add('亡神', G.WANG_SHEN[base], '主心机深沉，得失皆系于一念', src)
  })
  ;(G.TIAN_YI[dayGan] || []).forEach((z) => add('天乙贵人', z, '主危难之际有人援手', '日干'))
  if (G.WEN_CHANG[dayGan]) add('文昌贵人', G.WEN_CHANG[dayGan], '主读书、考试与文思', '日干')
  if (G.LU[dayGan]) add('禄', G.LU[dayGan], '主衣食、根基与自立', '日干')
  if (G.YANG_REN[dayGan]) add('羊刃', G.YANG_REN[dayGan], '主刚烈、果决与刀伤血光之虞', '日干')
  const hl = G.HONG_LUAN[yearZhi]
  if (hl) {
    add('红鸾', hl, '主婚恋喜事', '年支')
    add('天喜', G.CHONG[hl], '主欢悦添丁', '年支')
  }
  if (G.KUI_GANG.includes(pillars[2].ganZhi)) {
    hits.set('魁罡', { name: '魁罡', meaning: '主性格刚烈、掌生杀之权，忌破格', source: '日柱', pillars: ['日柱'], zhi: pillars[2].ganZhi })
  }
  const gans = pillars.map((p) => p.gan)
  for (const { name, seq } of G.SAN_QI) {
    const idx = gans.indexOf(seq[0])
    if (idx >= 0 && gans.slice(idx, idx + 3).join('') === seq.join('')) {
      hits.set(name, { name, meaning: '主博学鸿才、志趣超群', source: '四柱天干', pillars: ['干透'], zhi: seq.join('') })
    }
  }
  const dayKong = (pillars[2].xunKong || '').split('')
  dayKong.forEach((z) => {
    zhis.forEach((v, i) => {
      if (v !== z) return
      if (!hits.has('空亡')) hits.set('空亡', { name: '空亡', meaning: '该宫位之事易落空或反复', source: '日柱旬空', pillars: [], zhi: z })
      const item = hits.get('空亡')
      if (!item.pillars.includes(PILLAR_LABEL[i])) item.pillars.push(PILLAR_LABEL[i])
    })
  })
  return [...hits.values()].map((s) => ({ ...s, pillar: s.pillars.join('、') }))
}

export function buildChart(person, options = {}) {
  const { solar, input, used, corrected, sect, notes } = resolveSolar(person, options)
  const lunar = solar.getLunar()
  const ec = lunar.getEightChar()
  ec.setSect(sect)
  const gans = [ec.getYearGan(), ec.getMonthGan(), ec.getDayGan(), ec.getTimeGan()]
  const zhis = [ec.getYearZhi(), ec.getMonthZhi(), ec.getDayZhi(), ec.getTimeZhi()]
  const dayGan = gans[2]
  const pillars = gans.map((g, i) => pillarData(g, zhis[i], dayGan, PILLAR_LABEL[i], i, ec))

  const wuxingCount = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 }
  const wuxingRaw = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 }
  pillars.forEach((p, i) => {
    if (i !== 2) {
      wuxingCount[G.GAN_WX[p.gan]] += 1
      wuxingRaw[G.GAN_WX[p.gan]] += 1
    } else {
      wuxingRaw[G.GAN_WX[p.gan]] += 1
    }
    p.hideGanDetail.forEach((h) => {
      wuxingRaw[h.wx] += h.weight
    })
  })
  const rawTotal = Object.values(wuxingRaw).reduce((a, b) => a + b, 0) || 1
  const wuxingPercent = {}
  G.WX_LIST.forEach((w) => {
    wuxingPercent[w] = Math.round((wuxingRaw[w] / rawTotal) * 1000) / 10
  })
  const missing = G.WX_LIST.filter((w) => wuxingRaw[w] < 0.15)
  const dominant = [...G.WX_LIST].sort((a, b) => wuxingRaw[b] - wuxingRaw[a])

  const strength = computeStrength(dayGan, pillars, zhis[1], zhis)
  const geJu = computeGeJu(dayGan, pillars)
  const yongShen = computeYongShen(dayGan, strength, geJu, zhis[1], pillars)
  const shenSha = computeShenSha(dayGan, pillars)

  const gender = person.gender === 'female' ? 0 : 1
  let daYun = []
  let qiYun = null
  try {
    const yun = ec.getYun(gender)
    qiYun = {
      afterYears: yun.getStartYear(),
      afterMonths: yun.getStartMonth(),
      afterDays: yun.getStartDay(),
      startSolar: (() => { const s = yun.getStartSolar(); return `${s.getYear()}-${s.getMonth()}-${s.getDay()}` })(),
      forward: yun.isForward()
    }
    daYun = yun.getDaYun().slice(1, 11).map((d, i) => {
      const gan = d.getGanZhi()[0]
      const zhi = d.getGanZhi()[1]
      return {
        index: i,
        startYear: d.getStartYear(),
        endYear: d.getEndYear(),
        startAge: d.getStartAge(),
        ganZhi: d.getGanZhi(),
        gan,
        zhi,
        ganShiShen: G.shiShen(dayGan, gan),
        zhiShiShen: (G.ZHI_HIDE[zhi] || []).map((h) => G.shiShen(dayGan, h)),
        naYin: LunarUtil.NAYIN[d.getGanZhi()] || ''
      }
    })
  } catch (e) {
    qiYun = null
  }

  const yearGanForShengXiao = lunar.getYearGanIndexExact()
  return {
    personId: person.id || null,
    name: person.name || '',
    gender: person.gender || 'male',
    birthPlace: person.birthPlace || '',
    longitude: typeof person.longitude === 'number' ? person.longitude : null,
    birthTimeKnown: person.birthTimeKnown !== false,
    inputCalendar: person.calendarType || 'solar',
    birthInput: input,
    birthUsed: used,
    trueSolar: corrected,
    resolutionNotes: notes,
    ziShiSect: sect,
    lunar: {
      full: lunar.toString(),
      yearInChinese: lunar.getYearInChinese(),
      monthInChinese: lunar.getMonthInChinese(),
      dayInChinese: lunar.getDayInChinese(),
      isLeapMonth: lunar.getMonth() < 0
    },
    pillars,
    dayMaster: { gan: dayGan, wx: G.GAN_WX[dayGan], name: GAN_NAME[dayGan], yinYang: G.GAN_YANG[dayGan] ? '阳' : '阴', trait: G.WX_TRAIT[G.GAN_WX[dayGan]] },
    wuxingCount,
    wuxingRaw,
    wuxingPercent,
    wuxingMissing: missing,
    wuxingRank: dominant,
    strength,
    geJu,
    yongShen,
    shenSha,
    taiYuan: { ganZhi: ec.getTaiYuan(), naYin: LunarUtil.NAYIN[ec.getTaiYuan()] || '' },
    taiXi: { ganZhi: ec.getTaiXi(), naYin: LunarUtil.NAYIN[ec.getTaiXi()] || '' },
    mingGong: { ganZhi: ec.getMingGong(), naYin: LunarUtil.NAYIN[ec.getMingGong()] || '' },
    shenGong: { ganZhi: ec.getShenGong(), naYin: LunarUtil.NAYIN[ec.getShenGong()] || '' },
    xunKong: pillars.map((p, i) => ({ pillar: PILLAR_LABEL[i], xunKong: p.xunKong })),
    shengXiao: lunar.getYearShengXiaoExact ? lunar.getYearShengXiaoExact() : lunar.getYearShengXiao(),
    shengXiaoByLiChun: !!yearGanForShengXiao,
    xingZuo: xingZuoOf(used.month, used.day),
    daYun,
    qiYun,
    chartKey: chartKey(person, options)
  }
}

/** 出生信息指纹：任何一项改动都会让旧缓存失效 */
export function chartKey(person, options = {}) {
  const b = person.birth || {}
  const parts = [
    person.name || '',
    person.gender || '',
    person.calendarType || 'solar',
    b.year, b.month, b.day, b.hour ?? 0, b.minute ?? 0,
    person.leapMonth ? 1 : 0,
    person.longitude ?? '',
    person.birthTimeKnown === false ? 0 : 1,
    options.sect === 1 ? 1 : 2,
    options.centralMeridian ?? 120
  ]
  return G.hashSeed(parts.join('|')).toString(36)
}

export function dayInfo(dateStr) {
  const { year: y, month: m, day: d } = parseDate(dateStr)
  const solar = Solar.fromYmd(y, m, d)
  const lunar = solar.getLunar()
  return {
    date: dateStr,
    weekday: solar.getWeek(),
    weekdayCn: '日一二三四五六'[solar.getWeek()],
    lunarText: `${lunar.getYearInChinese()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    lunarMonth: lunar.getMonth(),
    lunarDay: lunar.getDay(),
    ganzhi: {
      year: lunar.getYearInGanZhiExact(),
      month: lunar.getMonthInGanZhiExact(),
      day: lunar.getDayInGanZhi(),
      time: ''
    },
    ganZhiDay: lunar.getDayInGanZhi(),
    naYin: LunarUtil.NAYIN[lunar.getDayInGanZhi()] || '',
    shengXiao: lunar.getDayShengXiao(),
    yi: lunar.getDayYi(),
    ji: lunar.getDayJi(),
    chong: lunar.getDayChongDesc(),
    chongShengXiao: lunar.getDayChongShengXiao(),
    sha: lunar.getDaySha(),
    pengZu: `${lunar.getPengZuGan()} ${lunar.getPengZuZhi()}`,
    xiu: `${lunar.getXiu()}宿 ${lunar.getXiuLuck()}`,
    tianShen: `${lunar.getDayTianShen()} ${lunar.getDayTianShenType()}（${lunar.getDayTianShenLuck()}）`,
    jishen: lunar.getDayJiShen(),
    xiongsha: lunar.getDayXiongSha(),
    caiWei: lunar.getDayPositionCaiDesc(),
    xiWei: lunar.getDayPositionXiDesc(),
    tai: lunar.getDayPositionTaiDesc ? lunar.getDayPositionTaiDesc() : '',
    festival: lunar.getFestivals ? lunar.getFestivals() : [],
    jieQi: (() => {
      const cur = lunar.getCurrentJieQi()
      const next = lunar.getNextJieQi()
      return {
        current: cur ? cur.getName() : '',
        next: next ? { name: next.getName(), date: `${next.getSolar().getYear()}-${next.getSolar().getMonth()}-${next.getSolar().getDay()}` } : null
      }
    })()
  }
}

export function hourPillarOf(dateStr, hour) {
  const { year: y, month: m, day: d } = parseDate(dateStr)
  validateClock(hour, 0)
  const lunar = Solar.fromYmdHms(y, m, d, hour, 0, 0).getLunar()
  const ec = lunar.getEightChar()
  return { gan: ec.getTimeGan(), zhi: ec.getTimeZhi(), ganZhi: ec.getTime() }
}

export function liuMonthGanZhi(dateStr) {
  const { year: y, month: m, day: d } = parseDate(dateStr)
  const lunar = Solar.fromYmd(y, m, d).getLunar()
  return { year: lunar.getYearInGanZhiExact(), month: lunar.getMonthInGanZhiExact() }
}

export function ganZhiOfDate(dateStr) {
  const { year: y, month: m, day: d } = parseDate(dateStr)
  const lunar = Solar.fromYmd(y, m, d).getLunar()
  return {
    year: lunar.getYearInGanZhiExact(),
    month: lunar.getMonthInGanZhiExact(),
    day: lunar.getDayInGanZhi()
  }
}

export { GAN_NAME, ZHI_NAME, PILLAR_LABEL }
