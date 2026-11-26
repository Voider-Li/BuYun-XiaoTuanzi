/**
 * 「趣占」每日娱乐项：全部由流日干支、十神与命中喜用忌推导，本地生成，不消耗 AI 调用。
 * 同一个人同一天结果固定（种子 = 命盘 key + 日期 + 条目名），每条都附一句依据，读者能核对是怎么算出来的。
 */
import * as G from './ganzhi.js'
import { dayFortune } from './transit.js'

const WX = G.WX_LIST
const pad = (n) => String(n).padStart(2, '0')
const keOf = (wx) => WX.find((w) => G.WX_KE[w] === wx)
// 土无定向（寄坤艮），座位类条目必须给一个能转的方向，否则会出现「屏幕转向中央」
const dirOf = (wx) => (wx === '土' ? '西南' : G.WX_DIRECTION[wx] || '背对门')

const ZHI_START = { 子: 23, 丑: 1, 寅: 3, 卯: 5, 辰: 7, 巳: 9, 午: 11, 未: 13, 申: 15, 酉: 17, 戌: 19, 亥: 21 }
const WX_ZHI = { 木: ['寅', '卯'], 火: ['巳', '午'], 土: ['辰', '戌', '丑', '未'], 金: ['申', '酉'], 水: ['亥', '子'] }
const WX_TASTE = { 木: '酸', 火: '苦', 土: '甘', 金: '辛', 水: '咸' }
const WX_FOOD = {
  木: ['绿叶菜', '香椿', '芹菜', '青梅', '豆芽'],
  火: ['番茄', '红椒', '苦瓜', '红豆沙', '烤红薯'],
  土: ['山药', '南瓜', '小米粥', '芋头', '栗子'],
  金: ['白萝卜', '莲藕', '雪梨', '银耳', '百合'],
  水: ['海带', '紫菜', '豆腐', '黑豆', '冬瓜']
}
const WX_DRINK = {
  木: ['茉莉花茶', '少糖柠檬水', '一杯温的芹菜汁'],
  火: ['乌龙', '莲子心茶', '常温酸梅汤'],
  土: ['小米汤', '无糖豆浆', '山药奶'],
  金: ['雪梨水', '白萝卜蜂蜜水', '凉白开里加一片柠檬'],
  水: ['热黑豆汤', '淡盐水', '海带汤']
}
const SNACK = ['独立包装的坚果', '一小袋海苔', '两块黑巧', '常温酸奶', '全麦饼干', '一根香蕉', '即食燕麦杯', '一小把南瓜子', '牛肉干', '冻干草莓']
const LOSE = ['伞', '耳机（向来只丢一只）', '工牌', '充电线', '外卖小票', '钥匙', '口罩', '那张门禁卡']
const DEL = ['相册里的截图', '聊天记录里你自己想撤回的那句', '购物车里放了三十天的东西', '待办里那条永远不会做的', '重复下载的说明书和表格', '通讯录里连名字都想不起来的人']
const TIDY = ['电脑桌面（只清左半边）', '抽屉第一层', '冰箱的中间那层', '文件名', '收藏夹', '包的内层']
const RITUAL = [
  '敲三下桌面，然后立刻把最难的那件事写进日历', '把水杯倒满，别让杯子空着过下午', '开窗十秒，换一口空气再回来',
  '删掉一张废片', '给绿植擦一次叶子', '把手机翻面扣三分钟', '去用冷水冲十秒手腕', '换一根充电线，不为了充电'
]
const PLACE = ['楼下便利店', '电梯里', '地铁换乘通道', '常去那家店的门口', '公司楼下的取餐架前', '一个你没想到的饭局']
const ROLE_DESK = {
  正官: { name: '流程里的人', tip: '可信度来自按规矩办事，今天别抄近道' },
  七杀: { name: '救火队长', tip: '火灭完之后，记得说清是谁点的' },
  正印: { name: '被依赖的军师', tip: '别人的问题听到一句就够，不必替他们答完' },
  偏印: { name: '角落里的研究者', tip: '把效率最高的那段时间留给自己，别开会' },
  食神: { name: '组局的开心果', tip: '饭桌上的好感，落成一件具体的事才算数' },
  伤官: { name: '说真话的人', tip: '真话分今天说和下周说，选一个' },
  正财: { name: '管账的人', tip: '把数字摆出来，比讲道理管用' },
  偏财: { name: '找机会的人', tip: '机会不止一个，别在同一处耗着' },
  比肩: { name: '并肩干活的', tip: '分工写清楚，交情才留得住' },
  劫财: { name: '被薅的那个', tip: '今天所有带「顺便」两个字的请求都要拒绝' }
}
const WHO_COMES = {
  正官: ['上级，或正式流程里的人（审批、HR、老师）', '一个需要你当场给承诺的人'],
  七杀: ['催你进度的人', '给你添麻烦、但也能替你说话的人'],
  正印: ['长辈、老师或合作很久的老客户', '来求助却不太会表达的人'],
  偏印: ['许久不联系的人', '问一个你答不上来的问题的人'],
  食神: ['想约你吃饭的人', '来当面夸你的人'],
  伤官: ['被你一句话怼到的人', '来找你出主意、其实只想被认同的人'],
  正财: ['客户，或那位会直接问你晚上吃什么的人', '把金额算得很清楚的人'],
  偏财: ['不太熟却带来机会的人', '一个计划之外的推销电话'],
  比肩: ['同事或同龄朋友', '拉你一起干同一件事的人'],
  劫财: ['找你借钱或让你先垫钱的人', '拉你凑单满减的人']
}
const TREAT = {
  正官: '请能给你盖章的那个人，地点安静，别点需要动手剥的',
  七杀: '此刻别请关键的人吃饭，话题会滑向审问',
  正印: '长辈或老师买单，你负责挑一个坐得下的地方',
  偏印: '一个人吃最舒服，不必硬组局',
  食神: '这顿你请，别人会记很久；挑你常去的那家',
  伤官: '你请可以，但那句玩笑话先想清楚再说',
  正财: '约那个人吃饭，话说明白，账也算明白',
  偏财: '有人抢着买单，而且暂时不图你什么',
  比肩: '叫上处境和你最像的那个人，AA，这场聊得值',
  劫财: '这顿最好 AA，别让面子替你付钱'
}
const MOUTH_RISK = {
  正官: ['别在群里接那句玩笑', '少评价流程，多问截止日期'],
  七杀: ['别当面对抗，把反驳写成文字', '少说「我不干」，多说「我什么时候干」'],
  正印: ['别打断别人的解释', '少用「以前我们就是这么做的」'],
  偏印: ['别把猜测当结论说出口', '少在群里追问，直接私聊'],
  食神: ['今天话不多，安全', '唯一要注意的是别答应饭局'],
  伤官: ['夸人要当众，评价人要私下', '别复述别人的原话，会变形'],
  正财: ['别谈钱的语气太软', '少说「都行」，会被理解成随便'],
  偏财: ['别在酒桌上定性', '机会类的话，留一句不要说满'],
  比肩: ['别比较谁更辛苦', '少接「你不是也……」这种话头'],
  劫财: ['今天别说「没问题」', '别人的账别替别人算']
}
const ANIMAL = {
  正官: ['端坐的柴犬', '值周的猫头鹰'],
  七杀: ['盯猎的鹰', '炸毛的刺猬'],
  正印: ['晒太阳的猫', '打盹的水豚'],
  偏印: ['夜行的猫', '躲起来的树懒'],
  食神: ['抱西瓜的海獭', '停不下来的仓鼠'],
  伤官: ['话多的鹦鹉', '护刺的豪猪'],
  正财: ['搬粮的蚂蚁', '数松果的松鼠'],
  偏财: ['捡亮片的喜鹊', '追蝴蝶的猫'],
  比肩: ['并排走的两只羊', '一起拉车的两匹马'],
  劫财: ['被薅的绵羊', '守着食盆的狗']
}
const ANIMAL_LINE = {
  用神: '这只今天状态在线，敢占最亮的那块位置',
  忌神: '这只今天有点炸毛，别人碰一下就躲',
  闲神: '这只今天不声不响，但事情办得完'
}

function spanOf(zhi) {
  const s = ZHI_START[zhi]
  return `${pad(s)}:00–${pad((s + 2) % 24)}:00`
}

function ctxOf(chart, dateStr) {
  const f = dayFortune(chart, dateStr)
  const s = f.scores
  const rel = (kind) => f.relations.some((r) => r.kind === kind)
  const says = (t) => f.relations.some((r) => r.text.includes(t))
  const dayWx = f.dayWx
  const rnd = (key) => G.hashSeed(`${chart.chartKey}|${dateStr}|${key}`)
  const pick = (list, key) => list[rnd(key) % list.length]
  const picks = (list, key, n) => G.pickSeeded(list, `${chart.chartKey}|${dateStr}|${key}`, n)
  const wd = f.almanac.weekday
  const weekend = wd === 0 || wd === 6
  // 今日取用：与首页幸运色/方位同源（流日五行为喜用则顺势，否则回补本命喜用），
  // 让吃、喝、方位、吉时、随身物全部指向同一个五行，读者对得上首页
  const todayWx = f.lucky.wx
  // 忌口/忌方/该沉默的时辰统一取「今日所忌」：流日本身就是忌神时忌神当值，否则取克今日取用的那一个五行
  const avoidWx = f.role === '忌神' ? dayWx : keOf(todayWx)
  const eat = {
    wx: todayWx,
    avoid: avoidWx,
    why: f.role === '忌神'
      ? `流日${f.dayGan}（${dayWx}）犯命中所忌，今日以${todayWx}为主，忌口跟着${dayWx}走`
      : f.role === '用神'
        ? `流日${f.dayGan}（${dayWx}）正落喜用，顺着${todayWx}吃；${avoidWx}克${todayWx}，那一类少碰`
        : `流日于命局是闲神，回补本命喜用${todayWx}；${avoidWx}克${todayWx}，少碰`
  }
  return {
    chart, f, s, dateStr, dayWx, rnd, pick, picks,
    dayGan: f.dayGan, dayZhi: f.dayZhi, ss: f.shiShen, role: f.role,
    xi: chart.yongShen.xi, ji: chart.yongShen.ji,
    todayWx, avoidWx, eat, weekend, weekdayCn: f.almanac.weekdayCn,
    goodDir: dirOf(todayWx), badDir: dirOf(avoidWx),
    gan: chart.dayMaster.gan, myWx: chart.dayMaster.wx,
    strong: (chart.strength?.score || 50) >= 50,
    taoHua: says('桃花'), yiMa: says('驿马'), guiRen: says('天乙贵人'), wenChang: says('文昌'),
    kong: rel('空亡') || says('旬空'), yangRen: G.YANG_REN[chart.dayMaster.gan] === f.dayZhi,
    chongDay: f.relations.some((r) => r.kind === '六冲' && r.pillar === '日柱'),
    heDay: f.relations.some((r) => r.kind === '六合' && r.pillar === '日柱'),
    sanHe: rel('三合'), ganHe: rel('天干'),
    luckyHourZhi: () => WX_ZHI[todayWx] || ['辰'],
    unluckyHourZhi: () => WX_ZHI[avoidWx] || ['申']
  }
}

const it = (key, label, value, note) => ({ key, label, value, note })

/** 下一个吉时：命中喜用五行对应的时辰；0–1 点仍算前一天的子时 */
function luckyCountdown(ctx, now) {
  const pool = ctx.luckyHourZhi()
  const starts = [...pool].map((z) => ZHI_START[z]).sort((a, b) => a - b)
  const zhiOf = (s) => G.ZHI.find((z) => ZHI_START[z] === s)
  const raw = now.getHours() + now.getMinutes() / 60
  const h = raw < 1 ? raw + 24 : raw
  const label = (s) => ({ zhi: zhiOf(s), span: spanOf(zhiOf(s)) })
  for (const s of starts) {
    if (h >= s && h < s + 2) return { state: 'now', ...label(s), minutes: Math.max(1, Math.round((s + 2 - h) * 60)) }
  }
  const ahead = starts.find((s) => s > h && s < 24)
  if (ahead !== undefined) return { state: 'next', ...label(ahead), minutes: Math.round((ahead - h) * 60) }
  const first = starts[0]
  return { state: 'tomorrow', ...label(first), minutes: Math.round((first + 24 - h) * 60) }
}

function foodGroup(ctx) {
  const { eat, s, ss, pick, picks, f, dayWx } = ctx
  const foods = picks(WX_FOOD[eat.wx], 'food' + eat.wx, 2)
  const cupHour = pick(WX_ZHI[eat.wx], 'cuphour')
  const avoidLine = {
    劫财: '别拼单凑满减，最后是你一个人吃三份',
    比肩: '别和同事点同一家，午饭会变成一个隐性比赛',
    偏印: '别信那句「这家新店评分很高」，第一次点就踩雷',
    伤官: '别点需要等的现做慢炖，等待会放大你的火气',
    七杀: '别边吃边谈最急的那件事，胃会替你抗议',
    正官: '别为了赶时间吃三天前剩的东西',
    正印: '别空腹喝浓茶当饭',
    偏财: '别为省五块钱换一家没吃过的店',
    正财: '别点超预算的那份，明天你会后悔',
    食神: '别因为「都试试」点六道菜'
  }
  const snack = picks(SNACK, 'snack', 3)
  // 火金主燥、土水主湿、木主疏泄：给水量按流日气候调，措辞跟算式一致
  const dry = dayWx === '火' || dayWx === '金'
  const damp = dayWx === '土' || dayWx === '水'
  const cups = Math.round(G.clamp(6 + Math.round((s.health - 55) / 15) + (dry ? 1 : 0) - (damp ? 1 : 0), 4, 10))
  const waterWhy = `健康分 ${s.health}，流日${dayWx}气${dry ? '主燥，多喝一杯' : damp ? '偏湿，不必硬灌' : '主疏泄，按平时的量即可'}`
  const sleepy = pick(ctx.strong ? ['未', '申'] : ['巳', '未'], 'sleepy')
  const breakfast = ctx.weekend
    ? '睡到自然醒也来得及，十点前都算早饭'
    : s.health < 50
      ? '吃，而且要在八点四十前吃完，这具身体今天需要垫底'
      : ss === '正财' || ss === '偏财'
        ? '再赶也别省，空着肚子谈钱容易让步'
        : ss === '偏印'
          ? '可以晚一点，但别跳过；你今天需要慢启动'
          : dayWx === '火'
            ? '先喝半杯温水再吃，不然一上午都燥'
            : '照平时的点吃，别跟着别人改时间'
  return [
    it('eat', '今日宜吃', `宜 ${foods.join('、')}（补${eat.wx}·味偏${WX_TASTE[eat.wx]}）；忌 ${pick(WX_FOOD[eat.avoid], 'avoid')}过量`, `依据：${eat.why}。`),
    it('drink', '今日饮品', pick(WX_DRINK[eat.wx], 'drink'), `依据：以${eat.wx}为今日入口，${eat.wx === '水' ? '小口温饮' : '别加太多糖'}。`),
    it('water', '喝够几杯', `${cups} 杯（约 ${cups * 250} ml）· 第一次提醒设在 ${cupHour}时（${spanOf(cupHour)}）`, `依据：${waterWhy}。`),
    it('takeout', '外卖避坑', avoidLine[ss] || '别在饿的时候挑店', `依据：今日${ss}主事${ctx.kong ? '，又逢旬空，等待类的事容易落空' : ''}。`),
    it('snack', '零食救急包', `${snack.join('、')} · 留到${sleepy}时（${spanOf(sleepy)}）吃`, `依据：日主${ctx.strong ? '偏旺' : '偏弱'}，${sleepy}时最困，需要提前补给。`),
    it('treat', '请客与被请', `${TREAT[ctx.ss]}；座位挑朝${ctx.goodDir}`, `依据：今日${ctx.ss}透干，取${eat.wx}主方${ctx.goodDir}。`),
    it('breakfast', '该不该吃早饭', breakfast, `依据：健康分 ${s.health}、${ctx.ss}主事、星期${ctx.weekdayCn}。`)
  ]
}

function peopleGroup(ctx) {
  const { s, ss, pick, picks, chart } = ctx
  let p = 34 + Math.round((72 - s.career) * 0.5)
  if (ctx.wenChang) p += 12
  if (ss === '正官' || ss === '七杀') p += 10
  if (ctx.chongDay) p += 8
  if (ctx.yangRen) p += 6
  if (ctx.kong) p -= 12
  if (ss === '食神' || ss === '伤官') p += 4
  if (ctx.weekend) p = Math.max(6, p - 34)
  p = Math.round(G.clamp(p, 6, 92))
  const guanWx = keOf(ctx.myWx)
  // 官杀对应的时辰，只留白天，避免给出凌晨的点名时间
  const hourPool = (WX_ZHI[guanWx] || []).filter((z) => ZHI_START[z] >= 7 && ZHI_START[z] <= 19)
  const askHour = pick(hourPool.length ? hourPool : ['巳', '午'], 'askhour')
  let at = Math.round((100 - s.romance) / 16) + (ss === '伤官' || ss === '食神' ? 2 : 0) + (ctx.heDay ? 1 : 0) + (ctx.rnd('at') % 3)
  if (ctx.weekend) at = ctx.rnd('atweek') % 3
  at = Math.max(0, Math.min(12, at))
  let tao = 1
  if (ctx.taoHua) tao += 2
  if (ctx.yiMa) tao += 1
  if (ctx.heDay || ctx.ganHe) tao += 1
  if (ctx.ss === '比肩' || ctx.ss === '劫财') tao += 1
  if (ctx.kong) tao -= 1
  tao = Math.max(1, Math.min(5, tao))
  const ju = G.SAN_HE.find((g) => g.zhis.includes(ctx.dayZhi))
  const noble = [...new Set([...(G.TIAN_YI[ctx.gan] || []), G.LIU_HE[ctx.dayZhi], ...(ju ? ju.zhis : [])].filter((z) => z && z !== ctx.dayZhi))].slice(0, 3)
  const first = {
    正官: '先回那个能给你盖章的人，一句话表态，别解释',
    七杀: '先回催得最紧的那条，把它降级成「我今晚之前给你」',
    正印: '先回长辈，再回工作',
    偏印: '先回那个只发了一句「在吗」的人，问清楚再投入情绪',
    食神: '先回让你放松的那条，正事排在下午',
    伤官: '先回最难听的那条，而且只回事实',
    正财: '先回执掌钱包的人',
    偏财: '先回那个新号码',
    比肩: '先回和你并行做事的那个人，把边界说清',
    劫财: '先回需要你确认钱的那条，其余都可以明天再说'
  }
  return [
    it('asked', '会不会被提问', `${ctx.weekend ? '概率压到 ' : '概率 '}${p}%${ctx.weekend ? '（周末，只有加班的人有风险）' : ''} · 最可能 ${askHour}时（${spanOf(askHour)}）`, `依据：今日${ss}透干、事业分 ${s.career}${ctx.wenChang ? '，流日临文昌' : ''}${ctx.chongDay ? '，又冲日支' : ''}${ctx.kong ? '；逢旬空，被问也问不出结果' : ''}。`),
    it('who', '最可能找你的人', picks(WHO_COMES[ss], 'who', 1)[0], `依据：${ss}在六亲上对应这一类人。`),
    it('noble', '今日贵人属相', `${noble.map((z) => G.SHENGXIAO[z]).join('、')}`, `依据：日主${ctx.gan}的天乙贵人在${(G.TIAN_YI[ctx.gan] || []).join('、')}${G.LIU_HE[ctx.dayZhi] ? `，流日${ctx.dayZhi}又与${G.LIU_HE[ctx.dayZhi]}六合` : ''}。`),
    it('at', '被 @ 次数', `约 ${at} 次${at === 0 ? '（今天没人提你，落得清静）' : at >= 7 ? '，记得把手机静音一次' : ''}`, `依据：人缘分 ${s.romance}，越忙乱的日子越容易被叫到${ctx.heDay ? '；流日与日支六合，找你的人顺路' : ''}${ctx.weekend ? '；周末基数低' : ''}。`),
    it('old', '偶遇旧人指数', `${'★'.repeat(tao)}${'☆'.repeat(5 - tao)} · 最可能的地点：${pick(PLACE, 'place')}`, `依据：${ctx.taoHua ? '流日踩中命中桃花' : '流日桃花不显'}${ctx.yiMa ? '，驿马主移动' : ''}${ctx.kong ? '，但今日旬空，认出了也别硬聊' : ''}。`),
    it('reply', '该先联系谁', first[ss], `依据：今日${ss}主事，按这个顺序回最省力。`)
  ]
}

function selfGroup(ctx) {
  const { s, ss, pick } = ctx
  let risk = 30
  if (ss === '伤官') risk += 26
  if (ss === '劫财') risk += 14
  if (ctx.yangRen) risk += 12
  if (ctx.chongDay) risk += 10
  if (ctx.ganHe) risk -= 6
  if (ss === '正印' || ss === '食神') risk -= 8
  risk += ctx.rnd('risk') % 9
  risk = Math.round(G.clamp(risk, 8, 96))
  const shut = pick(ctx.unluckyHourZhi(), 'shut')
  const healthLate = s.health < 50 ? -25 : s.health > 78 ? 10 : 0
  // 本命五行定基线作息，流日喜忌再前后挪一格，同一人每天不完全一样
  const dayShift = ctx.role === '忌神' ? -20 : ctx.role === '用神' ? 10 : 0
  const baseMinutes = { 木: 23 * 60 + 20, 火: 23 * 60, 土: 23 * 60 + 10, 金: 23 * 60 + 30, 水: 23 * 60 + 40 }[ctx.myWx] + healthLate + dayShift
  const sleepAt = `${pad(Math.floor(baseMinutes / 60) % 24)}:${pad(baseMinutes % 60)}`
  const sleepWhy = `日主${ctx.myWx}，健康分 ${s.health}，${ctx.role === '忌神' ? '流日犯忌，当晚早点收' : ctx.role === '用神' ? '流日落喜用，可略晚' : '流日平和，按本命作息'}`
  const skin = {
    木: ['发尾有点打结', '额头冒一颗'],
    火: ['脸比平时红一点', '太阳穴发紧'],
    土: ['早上脸有点浮肿', '后背发痒'],
    金: ['头皮容易出油', '鼻翼两侧发干'],
    水: ['头发塌得快', '手肘起皮']
  }
  const fix = ['今晚换温水洗脸', '换个枕套', '护发素只抹发尾', '明天提前二十分钟出门，让头发有时间干', '桌上放个小加湿器']
  return [
    it('mouth', '说话踩雷指数', `踩雷值 ${risk}/100 · ${MOUTH_RISK[ss][ctx.rnd('mouth') % 2]}`, `依据：${ss}主事${ctx.yangRen ? '，日主羊刃逢流日' : ''}${ctx.chongDay ? '，又冲日支' : ''}。`),
    it('silent', '宜沉默的时辰', `${shut}时（${spanOf(shut)}）· 这一格只回「收到」`, `依据：${shut}时属${ctx.avoidWx}，是今日该避的一面。`),
    it('sleep', '几点该睡', `${sleepAt} 前躺下`, `依据：${sleepWhy}。`),
    it('look', '头发与皮肤', `${pick(skin[ctx.dayWx] || skin[ctx.myWx], 'look')} · 对策：${pick(fix, 'fix')}`, `依据：流日${ctx.dayWx}气主外应，${G.WX_ORGAN[ctx.dayWx] || ''}最容易先有反应。`)
  ]
}

function deskGroup(ctx) {
  const { eat, pick, picks, f, ss } = ctx
  const itemByWx = {
    木: ['一小盆绿植', '木质书签', '一支没用过的铅笔'],
    火: ['红色卡套', '小手电', '一枚暖手宝'],
    土: ['陶瓷杯', '一块顺手的石头', '陶土小碟'],
    金: ['一枚硬币', '金属钥匙扣', '小剪刀'],
    水: ['小喷雾瓶', '蓝色手帕', '一只密封杯']
  }
  const where = ['左边口袋', '电脑包夹层', '笔袋', '水杯旁边', '外套内袋']
  const loseN = ss === '劫财' || ss === '比肩' || ctx.kong ? 2 : 1
  const lose = picks(LOSE, 'lose', loseN)
  const del = picks(DEL, 'del', 2)
  const tidy = pick(TIDY, 'tidy')
  const tidyHow = ss === '正印' || ss === '偏印' ? '按类别归，别按时间' : ss === '正财' || ss === '偏财' ? '按还能不能用归' : '只归一摞，剩下的明天再说'
  const deskThing = { 水: '水杯', 火: '发热的小电器和缠绕的充电线', 木: '快枯掉的植物', 金: '金属文具堆', 土: '一摞纸' }
  return [
    it('carry', '随身幸运物', `${pick(itemByWx[eat.wx], 'carry')} · 放${pick(where, 'where')}`, `依据：今日取${eat.wx}，物随五行。`),
    it('lose', '容易丢什么', lose.join('、'), `依据：${ss === '劫财' ? '劫财透干，主分利与遗失' : ctx.kong ? '今日旬空，承诺和物品都容易失踪' : '比劫在侧，顺手拿走是常态'}。`),
    it('del', '今日宜删', `${del[0]}${del[1] ? `，顺手也删${del[1]}` : ''} · 目标 ${3 + (ctx.rnd('deln') % 5)} 个`, `依据：${ss}主事，${eat.wx}气宜清理不宜囤积。`),
    it('tidy', '今日宜整理', `${tidy} · 方法：${tidyHow}`, `依据：今日${ss}透干，${ctx.strong ? '身旺可动手' : '身弱只动一小块，别开新战场'}。`),
    it('desk', '座位朝向', ctx.weekend ? `在家就把朝${ctx.badDir}那一侧清空` : `屏幕转向${ctx.goodDir}；${ctx.badDir}那一侧别堆${deskThing[ctx.avoidWx] || '杂物'}`, `依据：今日取${ctx.todayWx}，吉方${ctx.goodDir}；${ctx.avoidWx}气居${ctx.badDir}，让开。`),
    it('ritual', '厄运退散小仪式', `${pick(RITUAL, 'ritual')} · 做在${pick(ctx.luckyHourZhi(), 'ritualhour')}时`, `依据：流日${ctx.dayWx}气要一个小动作落地，${ctx.todayWx}当值的时辰最接得住。`)
  ]
}

/** 生成某一天的全部趣占内容 */
export function dailyFun(chart, dateStr, now = new Date()) {
  const ctx = ctxOf(chart, dateStr)
  const { pick } = ctx
  const countdown = luckyCountdown(ctx, now)
  const role = ROLE_DESK[ctx.ss] || { name: '路过的旅人', tip: '今天按自己的节奏走' }
  const animal = ANIMAL[ctx.ss] ? ANIMAL[ctx.ss][ctx.rnd('animal') % ANIMAL[ctx.ss].length] : '晒太阳的猫'
  return {
    version: 1,
    date: dateStr,
    ganzhi: ctx.f.ganzhi.day,
    shiShen: ctx.ss,
    role: ctx.role,
    weekdayCn: ctx.weekdayCn,
    lunarText: ctx.f.almanac.lunarText,
    todayWx: ctx.todayWx,
    avoidWx: ctx.avoidWx,
    goodDir: ctx.goodDir,
    badDir: ctx.badDir,
    colorName: ctx.f.lucky.colorName,
    colorHex: ctx.f.lucky.colorHex,
    headline: {
      persona: it('persona', '今日人设', `${role.name} · 戏份：${pick(['主角', '旁白', '救场嘉宾', '幕后', '临时顶班'], 'role')}`, `依据：${ctx.ss}透干主事，日主${ctx.strong ? '偏旺' : '偏弱'}。提醒：${role.tip}。`),
      animal: it('animal', '今日化身', `${animal}`, `依据：${ctx.ss}的性情加上流日${ctx.dayWx}，${ANIMAL_LINE[ctx.role] || ANIMAL_LINE.闲神}。`),
      countdown: {
        ...countdown,
        label: countdown.state === 'now' ? `${countdown.zhi}时吉时进行中` : countdown.state === 'next' ? `下一个吉时 ${countdown.zhi}时` : `今日吉时已过，明天 ${countdown.zhi}时`,
        span: countdown.span,
        minutes: countdown.minutes,
        note: `依据：今日取${ctx.todayWx}为用，对应${ctx.luckyHourZhi().join('、')}时。`
      }
    },
    groups: [
      { key: 'food', label: '今日食堂', hint: '吃什么是五行说了算', items: foodGroup(ctx) },
      { key: 'people', label: '谁在找你', hint: '十神对应今天会出现的那类人', items: peopleGroup(ctx) },
      { key: 'self', label: '今日的你', hint: '嘴、作息和外表的小提示', items: selfGroup(ctx) },
      { key: 'desk', label: '手边小事', hint: '带什么、丢什么、删什么', items: deskGroup(ctx) }
    ],
    disclaimer: '本页全部由本地命理规则引擎按当日干支推导，纯属娱乐，不构成任何医疗、投资或人际建议。'
  }
}

export default { dailyFun }
