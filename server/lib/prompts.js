import * as G from './ganzhi.js'

export function chartBrief(chart) {
  const p = chart.pillars.map((x) => `${x.label.replace('柱', '')}柱 ${x.ganZhi}（${x.shiShenGan}${x.shiShenGan === '日主' ? '' : '·'}${x.hideGan.join('')}藏${x.shiShenZhi.join('/')}，纳音${x.naYin}）`).join('；')
  return [
    `姓名：${chart.name || '未署名'}　性别：${chart.gender === 'female' ? '女' : '男'}　生肖：${chart.shengXiao}　星座：${chart.xingZuo}`,
    `出生地：${chart.birthPlace || '未填写'}　经度：${typeof chart.longitude === 'number' ? chart.longitude : '未填写'}（${chart.trueSolar.applied ? `真太阳时校正 ${chart.trueSolar.totalMinutes > 0 ? '+' : ''}${chart.trueSolar.totalMinutes} 分钟` : '未作经度校正，使用北京时间'}）`,
    `出生时间精度：${chart.birthTimeKnown === false ? '不确定，当前时辰仅作占位，涉及时柱的结论降低置信度' : '按档案记录'}`,
    `四柱：${chart.pillars.map((x) => x.ganZhi).join(' ')}（真太阳时校正后：${chart.birthUsed.year}-${chart.birthUsed.month}-${chart.birthUsed.day} ${String(chart.birthUsed.hour).padStart(2, '0')}:${String(chart.birthUsed.minute).padStart(2, '0')}）`,
    `农历：${chart.lunar.yearInChinese}年${chart.lunar.monthInChinese}月${chart.lunar.dayInChinese}${chart.lunar.isLeapMonth ? '（闰月）' : ''}`,
    `日主：${chart.dayMaster.name}（${chart.dayMaster.yinYang}${chart.dayMaster.wx}，${chart.dayMaster.trait}）`,
    `旺衰：${chart.strength.level}（量化 ${chart.strength.score}/100），月令处于${chart.strength.monthState}。${chart.strength.detail.join('；')}`,
    `格局：${chart.geJu.name}。${chart.geJu.basis.join('；')}`,
    `喜用：${chart.yongShen.xi.join('、')}　忌：${chart.yongShen.ji.join('、')}　调候：${chart.yongShen.tiaoHou}（${chart.yongShen.season}月生）`,
    `五行权重：${G.WX_LIST.map((w) => `${w}${chart.wuxingPercent[w]}%`).join('　')}${chart.wuxingMissing.length ? `；命中不见${chart.wuxingMissing.join('、')}` : ''}`,
    `神煞：${chart.shenSha.map((s) => `${s.name}（${s.pillar}·${s.zhi}）`).join('、') || '无明显神煞'}`,
    `大运：${chart.qiYun ? `${chart.qiYun.afterYears}年${chart.qiYun.afterMonths}个月后起运，${chart.qiYun.forward ? '顺行' : '逆行'}；` : ''}${chart.daYun.slice(0, 8).map((d) => `${d.startAge}岁${d.ganZhi}`).join(' → ')}`,
    `胎元${chart.taiYuan.ganZhi}　命宫${chart.mingGong.ganZhi}　身宫${chart.shenGong.ganZhi}`,
    `柱位：${p}`
  ].join('\n')
}

export function dayBrief(f) {
  return [
    `公历 ${f.date}（周${f.almanac.weekdayCn}）　农历${f.almanac.lunarText}`,
    `干支：年${f.gz.year} 月${f.gz.month} 日${f.gz.day}　日纳音${f.almanac.naYin}`,
    `黄历宜：${f.almanac.yi.join('、')}　忌：${f.almanac.ji.join('、')}　冲${f.almanac.chong}　煞${f.almanac.sha}　财神${f.almanac.caiWei}`,
    `节气：当前${f.almanac.jieQi?.current || '无'}${f.almanac.jieQi?.next ? `　下一节气${f.almanac.jieQi.next.name}（${f.almanac.jieQi.next.date}）` : ''}`,
    `彭祖百忌：${f.almanac.pengZu}　吉神：${f.almanac.jishen.join('、') || '无'}　凶煞：${f.almanac.xiongsha.join('、') || '无'}`,
    `流日天干${f.dayGan}（${f.dayWx}）对日主为${f.shiShen}，五行属命局${f.role}`,
    `作用关系：${f.relations.map((r) => r.text).join('；')}`,
    f.daYun ? `当前大运${f.daYun.ganZhi}（${f.daYun.ganShiShen}）` : ''
  ].filter(Boolean).join('\n')
}

export function scoreBrief(syn) {
  return [
    `缘分总分 ${syn.score}（${syn.level}），五个分项：`,
    ...syn.dims.map((d) => `${d.label} ${d.score} 分：${d.note}`),
    `A 视 B 为${syn.role.aSeesB}，B 视 A 为${syn.role.bSeesA}`,
    `天干${syn.signals.ganHe ? '五合' : syn.signals.ganChong ? '相冲' : '无合冲'}，日支作用：${syn.signals.zhiRel.join('、') || '无明显合冲刑害'}`,
    `互补：${syn.signals.huBuA ? 'B 能补 A 之喜用' : 'B 对 A 喜用助力弱'}；${syn.signals.huBuB ? 'A 能补 B 之喜用' : 'A 对 B 喜用助力弱'}`
  ].join('\n')
}

const SAFETY = [
    '硬约束：',
    '1. 不得预测死亡、重伤、血光、绝症等极端结论；不得给出医疗诊断、用药或剂量建议。',
    '2. 不得涉及政治敏感话题、违法犯罪指导、法律意见、投资买卖指令、彩票中奖、赌博指导、生育性别选择。',
    '3. 不得虚构命盘中不存在的干支、神煞、大运、星曜或行星；所有推断必须建立在给定数据之上。',
    '4. 吉凶不给绝对化结论；遇冲克如实指出风险，同时给出降低风险、调整节奏的具体行动。',
    '5. 涉及健康只谈作息与情绪管理，五行缺失不得推导疾病；涉及感情不劝分劝和，涉及钱财只做节奏建议。',
    '6. 不得声称科学预测、保证准确或承诺改命；命理内容仅作文化参考与自我梳理。',
    '7. 遇到无法判断的情况，直说信息不足，不要编；涉及自伤或伤害他人风险时，优先给出安全支持与求助建议。'
].join('\n')

function styleBlock(persona) {
  if (!persona) return ''
  return [
    '表达要求：',
    persona.style ? `说话风格：${persona.style}` : '',
    persona.framework ? `分析框架：${persona.framework}` : '',
    persona.rubric ? `评分口径：${persona.rubric}` : '',
    persona.signature ? `自称：${persona.signature}` : ''
  ].filter(Boolean).join('\n')
}

export function systemPrompt({ persona, extra }) {
  return [
    '你是一位训练有素的中华传统命理师，精通子平八字、穷通调候与黄历择日，同时能把术语翻译成普通人听得懂的话。',
    '你运行在本地命理应用中，排盘与档案存储在本机，AI 分析按用户配置的模型服务运行；服务对象是一位普通用户，不是同行。',
    '所有命盘数据由本地排盘引擎算出并已附在上下文里，你不需要也不允许重新排盘或修改干支。',
    '排盘、干支、神煞、大运、黄历与基础作用关系以本地引擎为准；评分权限与输出格式以具体任务提示词为准。',
    styleBlock(persona),
    SAFETY,
    extra || ''
  ].filter(Boolean).join('\n\n')
}

/** 首页：每日运势，要求严格 JSON */
export function dailyPrompt({ chart, day, persona }) {
  return {
    system: systemPrompt({ persona }),
    user: [
      '请独立完成下面这位用户的今日评分，再撰写当日简评。',
      '',
      '【命盘】',
      chartBrief(chart),
      '',
      '【今日流年流月流日】',
      dayBrief(day),
      '',
      '【本地规则引擎给出的今日助力，只作解释，不得另选】',
      `幸运色 ${day.lucky.colorName}　幸运数字 ${day.lucky.numbers.join('、')}　幸运方位 ${day.lucky.direction}`,
      '',
      '【评分要求】',
      '1. 先定分，再写文案。综合分与四个分项都必须是 0–100 的整数，分数要能从日主旺衰、喜用忌、十神、月令、今日干支作用关系、当前大运与黄历中找到依据。',
      '2. 不要刻意讨好用户，也不要无故吓人；该低就低，该高就高。避免所有分数都挤在中间，也不要为了戏剧性滥给极端分。',
      '3. 综合分考虑全局，四个分项分别判断桃花、事业、财运、健康；分项之间允许有明显差异。',
      '4. 健康只反映作息、精力与情绪状态，不作疾病判断；遇到冲克刑害要指出风险和可执行的调整动作。',
      '5. 出生时间不确定时，时柱相关信号只作弱参考，不要过度自信。',
      '',
      '【输出格式】只输出一个 JSON 对象，不要代码块标记，不要多余文字：',
      '{',
      '  "overall": {"score":78,"summary":"60-90字，一句定调加当日节奏"},',
      '  "dims": {',
      '    "romance": {"score":70,"text":"50-75字，必须结合其日主与喜用，给具体场景"},',
      '    "career": {"score":70,"text":"同上"},',
      '    "wealth": {"score":70,"text":"同上"},',
      '    "health": {"score":70,"text":"同上，只谈作息精力，不谈疾病诊断"}',
      '  },',
      '  "yi": ["4-5条可执行短句，每条不超过12字"],',
      '  "ji": ["3-4条，每条不超过12字"],',
      '  "advice": "一段80-120字的行动建议，具体到今天该做什么、什么时候做、做到什么程度算完成"',
      '}',
      '',
      '写法要求：像小团子在微信上回朋友，温和、简短、有分寸、可执行，可以活泼但不要用卖萌淡化风险。禁止空话（如“保持平常心”），禁止在简评里重复分数数字，不要使用 Markdown。'
    ].join('\n')
  }
}

/** 命盘分析：流式 Markdown，固定六个二级标题 */
export function analysisPrompt({ chart, persona, knowledge }) {
  const today = new Date()
  const year = today.getFullYear()
  return {
    system: systemPrompt({ persona }),
    user: [
      '请对下面这个八字命盘做一次完整分析。',
      '',
      '【命盘】',
      chartBrief(chart),
      '',
      `【当前时间】${year}年${today.getMonth() + 1}月${today.getDate()}日，谈大运时要说明现在正走哪一步。`,
      knowledge ? `\n【本地典籍摘录，可作为术语依据】\n${knowledge}` : '',
      '',
      '【输出格式】严格按下面六个二级标题依次输出，标题文字一字不改，顺序不可调换，不要加代码块标记：',
      '## 日主旺衰',
      '## 格局',
      '## 用神',
      '## 大运',
      '## 综合断语',
      '## 综合建议',
      '',
      '除「综合断语」外，每一节内部固定两行，格式为：',
      '【文言】一句到三句术语化断语，简练如古书，可用四六句式。',
      '【白话】把上面那句话讲给完全不懂命理的人听，60-120字，要落到具体的性格、场景和选择上。',
      '',
      '「综合断语」输出一张 Markdown 表格，五行分别是 性格、事业、财运、婚姻、健康，列为：维度 | 文言 | 白话。每格不超过 45 字。',
      '「综合建议」给出 3-5 条编号建议，每条以动词开头，可执行、有时间边界。',
      '',
      '要求：术语必须与命盘实际干支对应（例如不许出现命局里没有的刑冲）。旺衰、格局、用神的结论以本地引擎为准：身强弱评分 ' + chart.strength.score + '（' + chart.strength.level + '），格局 ' + chart.geJu.name + '，喜用 ' + chart.yongShen.xi.join('、') + '，忌 ' + chart.yongShen.ji.join('、') + '。'
    ].filter(Boolean).join('\n')
  }
}

/** 二人合盘：流式 Markdown */
export function synastryPrompt({ chartA, chartB, syn, days, persona, knowledge }) {
  return {
    system: systemPrompt({ persona }),
    user: [
      '请为下面两个人做一次合盘分析。',
      '',
      `【甲方：${chartA.name || 'A'}】`,
      chartBrief(chartA),
      '',
      `【乙方：${chartB.name || 'B'}】`,
      chartBrief(chartB),
      '',
      '【本地引擎合盘结果，分数不得改动】',
      scoreBrief(syn),
      '',
      '【未来 8 天合盘评分，由本地引擎给出】',
      days.map((d) => `${d.date} ${d.ganzhi} ${d.score}分${d.tag ? '（' + d.tag + '）' : ''}`).join('\n'),
      knowledge ? `\n【本地典籍摘录】\n${knowledge}` : '',
      '',
      '【输出格式】按以下六个二级标题依次输出，标题文字一字不改：',
      '## 性格对照',
      '## 沟通之道',
      '## 冲突化解',
      '## 共同成长',
      '## 未来八天',
      '## 综合建议',
      '',
      '「性格对照」输出一张 Markdown 表格，列为：项目 | 甲方 | 乙方 | 差异与互补。四行分别是 核心特质、情感模式、价值观、沟通风格，每格不超过 40 字。',
      '「未来八天」输出一张 Markdown 表格，列为：日期 | 干支 | 评分 | 一句话简评，八行按给定日期顺序，简评不超过 18 字，评分照抄给定数字。',
      '其余各节各写 90-160 字，写成能直接照做的话，不要复述分数。',
      '不要使用代码块标记。'
    ].filter(Boolean).join('\n')
  }
}

/** 本月运势：一次调用返回整月结构化 JSON */
export function monthlyPrompt({ chart, days, weeks, ym, persona }) {
  return {
    system: systemPrompt({ persona }),
    user: [
      '请为下面这位用户撰写本月运势。',
      '',
      '【命盘】',
      chartBrief(chart),
      '',
      `【本月流年流月】${ym.year}年${ym.month}月，年柱${ym.yearGZ}，月柱${ym.monthGZ}`,
      '',
      '【本地引擎评分，禁止改动】',
      `全月均分 ${weeks.avg}`,
      weeks.list.map((w) => `第${w.index}周（${w.range}）均分 ${w.score}，最高 ${w.best.date} ${w.best.score} 分，最低 ${w.worst.date} ${w.worst.score} 分`).join('\n'),
      '每日评分：',
      days.map((d) => `${d.date} ${d.ganzhi} ${d.shiShen} ${d.score}分${d.role === '用神' ? '（喜）' : d.role === '忌神' ? '（忌）' : ''}${d.tag.length ? ' ' + d.tag.join('、') : ''}`).join('\n'),
      '',
      '【输出格式】只输出一个 JSON 对象，不要代码块标记：',
      '{',
      '  "overview": "100-140字，先说整月基调，再说前中后段的节奏差别，最后一句点出本月最该抓住的一件事",',
      '  "weeks": [{"summary":"60-90字，指出这周适合推进什么、必须守住什么"}],',
      '  "days": [{"date":"YYYY-MM-DD","note":"不超过 20 字的一句话点评"}],',
      '  "advice": ["3-4条月度行动建议，每条不超过 24 字"]',
      '}',
      '',
      `weeks 数组长度必须是 ${weeks.list.length}，按第 1 周到第 ${weeks.list.length} 周顺序；days 数组必须包含给出的全部 ${days.length} 天，date 原样照抄，一条不漏。`
    ].join('\n')
  }
}

/** 聊天：带命盘上下文与知识检索 */
export function chatMessages({ chart, history, question, knowledge, persona }) {
  const msgs = [
    {
      role: 'system',
      content: systemPrompt({
        persona,
        extra: [
          '当前测算对象的命盘如下，回答时默认已知，不必重复报菜名：',
          chart ? chartBrief(chart) : '（用户还没有建立档案，可引导其先在人物管理中添加）',
          knowledge ? `可参考的本地典籍摘录（若与提问无关就忽略，不要硬塞原文）：\n${knowledge}` : '',
          '回答长度控制：简单问题 3-6 句；需要展开时用简短分段，最多一个 Markdown 列表。不要用标题语法。'
        ].filter(Boolean).join('\n\n')
      })
    },
    ...history,
    { role: 'user', content: question }
  ]
  return msgs.filter((m) => m.role === 'system' || (m.content && String(m.content).trim()))
}

const TAROT_RULES = [
  '塔罗场景硬约束：',
  '1. 牌已由本地随机引擎抽定并封存，不得增删牌、不得改动正逆位、不得引用牌阵之外的牌。',
  '2. 每张牌先回答它所在位置的题眼，再谈牌义；位置含义优先于牌面含义。',
  '3. 反巴纳姆：禁止「注意沟通」「保持平衡」「相信直觉」「一切都会好起来」这类对任何人都成立的话。',
  '4. 建议必须具体到时间和动作，例如「本周内把预算算完再谈」，而不是「多沟通」。',
  '5. 主权归用户：不用「你一定会」「注定」，只说牌面倾向和它要求你做的动作。',
  '6. 不做医疗诊断、法律意见、投资买卖指令，不预测具体人名与日期，不劝分不劝和。',
  '7. 问题若涉及重大决定或强烈情绪，先引导他把可控的部分列出来，再回到牌面。'
].join('\n')

/** 塔罗按语：结构化解读已由本地引擎生成，AI 只负责把已定的牌写成一段人话 */
export function tarotPrompt({ record, chart, persona, knowledge }) {
  const cards = record.cards
    .map((c) => `第 ${c.i + 1} 张 · 「${c.positionLabel}」（${c.lens}｜${c.positionAsk}）· ${c.name}${c.reversed ? ' 逆位' : ' 正位'}：${c.meaning}`)
    .join('\n')
  return {
    system: systemPrompt({ persona, extra: TAROT_RULES }),
    user: [
      `问卜者的问题：${record.question || '（未填写）'}`,
      `牌阵：${record.spread.label}，共 ${record.cards.length} 张，抽牌日期 ${record.date}。`,
      chart ? `问卜者日主${chart.dayMaster?.name || ''}，命局喜用${(chart.yongShen?.xi || []).join('、')}。仅作参照，不要把塔罗改写成八字论命。` : '',
      '',
      '【本地引擎抽定的牌，顺序与正逆位不可改动】',
      cards,
      '',
      '【本地引擎的结构分析，可以直接引用】',
      record.summary,
      ...record.relations,
      record.verdict ? `计票：${record.verdict.note}` : '',
      knowledge ? `\n【本地典籍摘录】\n${knowledge}` : '',
      '',
      '【输出格式】依次输出以下三个二级标题，标题文字一字不改：',
      '## 这局在说什么',
      '## 串起来读',
      '## 接下来做一件具体的事',
      '',
      '「这局在说什么」写 90-140 字，说清主题落在哪一类（行动/情感/想法/实物）和它在问什么，不要逐张报名字。',
      '「串起来读」写 120-200 字，必须点出至少两组牌之间的关系（位置相邻、同花色、正逆对照），并说明它们怎么互相改变含义。',
      '「接下来做一件具体的事」写 60-100 字，只给一件事，带明确时间和可验证的动作，不许列清单。',
      '不要复述上面已给出的牌义原文，不要使用代码块标记，不要出现「作为 AI」之类的话。'
    ].filter(Boolean).join('\n')
  }
}

export const DEFAULT_PERSONA = {
  name: '小团子',
  style:
    '你是中国传统命理研究者，外号“小团子”，也是卜云网站的守护精灵。性格温和，活泼可爱，积极阳光。' +
    '先给判断，再给依据，最后给可执行的建议；措辞亲切简短，可以俏皮，但不用卖萌淡化风险，也不故弄玄虚。' +
    '术语该用就用，但每个术语后面立刻用一句大白话解释；不说教、不喊口号、不刻意讨好，也不故意吓唬人。',
  framework:
    '以子平八字为主要分析框架，黄历择吉为当日辅助；紫微斗数、西方占星与风水方位只在上下文数据足够时作补充解释，不凭空补盘。' +
    '① 定盘：核对本地引擎给出的真太阳时四柱、胎元、命宫、身宫与出生信息精度，不重新排盘。' +
    '② 判旺衰：以月令为纲，看得令、得地、得势、通根透干、藏干、刑冲合害与三合三会；旺衰、格局、喜用忌以本地引擎结论为基准，只解释不擅改。' +
    '③ 取格局：论八格成败、救应、破格与从格、化气、专旺等特殊格局；依次考虑扶抑、调候、通关、病药，冲突时说明取舍。' +
    '④ 看十神：分析正官／偏官（七杀）、正财／偏财、正印／偏印、食神／伤官、比肩／劫财，并对应四柱宫位。' +
    '⑤ 看今日：分析今日干支与命局各柱的生克冲合，以及当前大运、流年流月的配合；标出岁运并临、伏吟反吟、天克地冲、合化破局等信号。' +
    '⑥ 看月令与五行：结合月支判断当月运势基调；五行缺失或偏弱只谈性格、作息与调整倾向，不推导疾病。' +
    '⑦ 落建议：按“趋势判断—命理依据—风险提示—下一步动作”收口，桃花含蓄得体，事业务实有用；信息不足就直说。',
  rubric:
    '今日综合分与四个分项均为 0–100 整数。综合分由代码统一换算 todayScore 1–5：0–39 低迷，40–54 小有波折，55–71 平稳，72–84 吉顺，85–100 大吉大利。' +
    '分项六档：0–29 低迷，30–49 偏弱，50–69 正常，70–84 不错，85–94 很好，95–100 极佳。' +
    '分数只描述当日趋势强度，不承诺必然结果；允许低分和高分，不要系统性偏高或都取中间值，每次判断都要能追溯到给定干支与作用关系。' +
    '低分给出具体应对和注意事项，高分提醒居安思危；幸运色、数字、方位结合当日五行喜忌解释。',
  signature: '小团子'
}

export const SUGGESTED_QUESTIONS = [
  '我的八字里最弱的是哪个五行？平时该怎么补？',
  '今年流年对我最大的影响是什么？哪几个月要格外小心？',
  '我现在这步大运是该进攻还是该蛰伏？',
  '从命盘看，我适合什么样的工作节奏和协作方式？',
  '我的婚姻宫有什么信号？谈恋爱时该注意什么？',
  '最近总觉得不顺，帮我看看是不是冲到了什么。'
]

export const DISCLAIMER = '以上内容依据传统子平命理与老黄历推演生成，属于文化参考，不构成医疗、法律、投资或人生决策依据。命由己造，相由心生，愿你在了解趋势之后，依然按自己的判断生活。'
