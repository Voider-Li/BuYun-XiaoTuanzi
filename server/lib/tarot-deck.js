/**
 * 塔罗牌义库（78 张）：只管「这张牌是什么意思」，不管怎么抽。
 * 抽牌由 tarot.js 的 CSPRNG 决定，这里任何一张牌都不该被 AI 或随机函数之外的逻辑挑走。
 *
 * 逆位写法遵循塔罗圈的折中：逆位是正位的减弱 / 内化 / 过度，不是正位的反义词。
 * 小阿卡纳按「花色 × 阶位」组合，与牌面设计本身一致（伟特牌的 56 张就是这么画的）；
 * 大阿卡纳逐张单写，因为它们各有独立叙事。
 */

/** 四花色。宝剑取象为风，落到五行借「木」（生长、条达、also 主思虑舒展）；星币取象为土。 */
export const SUITS = {
  wands: { key: 'wands', cn: '权杖', en: 'Wands', el: '火', wx: '火', domain: '行动与热情', field: '这件事本身', dir: '正南' },
  cups: { key: 'cups', cn: '圣杯', en: 'Cups', el: '水', wx: '水', domain: '情感与关系', field: '你的感受和人', dir: '正北' },
  swords: { key: 'swords', cn: '宝剑', en: 'Swords', el: '风', wx: '木', domain: '思维与沟通', field: '想法和说出口的话', dir: '正东' },
  pentacles: { key: 'pentacles', cn: '星币', en: 'Pentacles', el: '土', wx: '土', domain: '金钱与实务', field: '钱、时间和身体', dir: '中央' }
}

export const SUIT_LIST = [SUITS.wands, SUITS.cups, SUITS.swords, SUITS.pentacles]

/** 阶位模板。{d} 会被替换成花色的 domain，读起来仍是一句人话。 */
const RANKS = [
  { key: 'ace', label: '一', num: 1, kw: '新起点', kwR: '迟迟未动',
    u: '{d}上出现一个全新的开头，东西已经握在手里了。',
    r: '{d}的机会被推迟了，或者还停在打算阶段，没落地。' },
  { key: 'two', label: '二', num: 2, kw: '权衡', kwR: '内耗',
    u: '{d}正被放在天平上称，两边都在等你表态。',
    r: '{d}的犹豫已经拖成了内耗，不选本身也是一种选。' },
  { key: 'three', label: '三', num: 3, kw: '成形', kwR: '步调乱',
    u: '{d}开始被别人看见，多一个人搭手就能再往前一步。',
    r: '{d}的节奏被分工或不同意见打乱了，先把人手理清。' },
  { key: 'four', label: '四', num: 4, kw: '稳固', kwR: '僵住',
    u: '{d}进入一段稳定期，同时也是待得有点舒服的舒适区。',
    r: '{d}的稳已经发僵，需要你先动一下才解得开。' },
  { key: 'five', label: '五', num: 5, kw: '缺口', kwR: '正在回血',
    u: '{d}这里出现了失落、竞争或损耗，代价得认下来。',
    r: '{d}最难的那一阵正在过去，先别急着复盘谁的责任。' },
  { key: 'six', label: '六', num: 6, kw: '往来', kwR: '不对等',
    u: '{d}有来有回，你给出去的会以别的形式回来。',
    r: '{d}的付出和回报不对等，或者你还在欠着没还。' },
  { key: 'seven', label: '七', num: 7, kw: '守候', kwR: '该撤了',
    u: '{d}走到需要守的一段时间，场面比实际更乱。',
    r: '{d}的动摇是有道理的，这时候考虑撤退不算输。' },
  { key: 'eight', label: '八', num: 8, kw: '苦功', kwR: '换方向',
    u: '{d}靠重复劳动往前推，慢，但每一步都算数。',
    r: '{d}的路径该换了，或者你想跳到的那一步还没到。' },
  { key: 'nine', label: '九', num: 9, kw: '将满', kwR: '差口气',
    u: '{d}接近收口，只剩最后一口气没使完。',
    r: '{d}差的那一点在情绪上，不在事情本身上。' },
  { key: 'ten', label: '十', num: 10, kw: '收尾', kwR: '拖尾',
    u: '{d}走到尽头，这一段的结果已经定型。',
    r: '{d}收得不干净，需要你主动切断才不会一直往下漏。' },
  { key: 'page', label: '侍从', num: 11, kw: '学徒', kwR: '试探',
    u: '{d}先以一个消息、一个新手姿态出现，值得记一笔。',
    r: '{d}的试探没落到实处，也可能有人在装懂。' },
  { key: 'knight', label: '骑士', num: 12, kw: '推进', kwR: '失速',
    u: '{d}开始加速，来得比你预计的更快一些。',
    r: '{d}的推进要么失控要么干脆停住，先看方向对不对。' },
  { key: 'queen', label: '王后', num: 13, kw: '拿捏', kwR: '情绪接管',
    u: '{d}靠你把分寸和感觉拿捏住，这一张要的是内在功夫。',
    r: '{d}正在被情绪替你做决定，先把话说出口的那股劲压一压。' },
  { key: 'king', label: '国王', num: 14, kw: '定规', kwR: '标准过头',
    u: '{d}被规则和经验稳住，可以交给流程或一个靠得住的人。',
    r: '{d}被权威或固执压住了，现成的标准这次不合身。' }
]

/** 22 张大阿卡纳：逐张写，逆位不写成正位的反面。 */
const MAJORS = [
  { num: 0, cn: '愚者', en: 'The Fool', kw: '启程', kwR: '没看路',
    u: '包袱留在原地，人先走了——一件事刚开头，还没有代价。',
    r: '同样的路，这次是没看路的冲动；或者是该迈的那一步没敢迈。' },
  { num: 1, cn: '魔术师', en: 'The Magician', kw: '工具齐了', kwR: '话术',
    u: '桌上该有的都有，差的就是你出手把它拼起来。',
    r: '有能力却没落到实处，或者在用漂亮话包装一个还没做的事。' },
  { num: 2, cn: '女祭司', en: 'The High Priestess', kw: '先别摊牌', kwR: '自我欺骗',
    u: '答案在信息不全的那一侧，这一张建议你先按着不说。',
    r: '直觉被杂音盖住了，或者你其实知道，只是不肯承认。' },
  { num: 3, cn: '皇后', en: 'The Empress', kw: '在养东西', kwR: '透支',
    u: '是投入会看得见长大的阶段，浇水比检查根系更有用。',
    r: '照顾过度或太久没照顾自己，账已经在身体上了。' },
  { num: 4, cn: '皇帝', en: 'The Emperor', kw: '立规矩', kwR: '失控/退让',
    u: '靠结构和边界把事定下来，这一张不讲情面只讲秩序。',
    r: '控制欲越了界，或者你该负责的位置上退了一步。' },
  { num: 5, cn: '教皇', en: 'The Hierophant', kw: '有现成路', kwR: '不合身',
    u: '有走过的流程或前辈可以借，别在这种地方自创。',
    r: '不愿走被验证过的路；或者给建议的那套标准根本不合你的处境。' },
  { num: 6, cn: '恋人', en: 'The Lovers', kw: '要表态', kwR: '回避选择',
    u: '两个都真心想选的东西出现了，这一张要你先承认自己偏好。',
    r: '在回避选择，或者底下价值观先不一致了，表面还和平。' },
  { num: 7, cn: '战车', en: 'The Chariot', kw: '拽成一条线', kwR: '劲不往一处',
    u: '两匹方向不同的马被缰绳拽成一条直线，靠意志推进。',
    r: '力气分散了，或者正在硬撑一场本不该赢的竞赛。' },
  { num: 8, cn: '力量', en: 'Strength', kw: '按住不压', kwR: '耐心用尽',
    u: '用耐心把局面按住，而不是用蛮力压住。',
    r: '对自己的耐心先耗尽了，脾气已经越过分寸。' },
  { num: 9, cn: '隐士', en: 'The Hermit', kw: '需要独处', kwR: '失联太久',
    u: '需要一段没人打扰的时间，把这件事从头想通。',
    r: '躲得有点久了，该找人问一句了。' },
  { num: 10, cn: '命运之轮', en: 'Wheel of Fortune', kw: '换阶段', kwR: '原地绕',
    u: '事情在换阶段，主动权不全在你手上，顺势比硬推省劲。',
    r: '像在原地绕圈，等外部条件松动再动作。' },
  { num: 11, cn: '正义', en: 'Justice', kw: '按应得的谈', kwR: '标准偏了',
    u: '按事实和应得的结果谈，不讲情分也不讲委屈。',
    r: '秤砣偏了，或者你在替一个不合理的结果背书。' },
  { num: 12, cn: '倒吊人', en: 'The Hanged Man', kw: '换个角度', kwR: '白耗',
    u: '停下来换个角度，这局暂时使不上劲，使劲也没用。',
    r: '代价已经付了却没换来领悟，还在原地耗着。' },
  { num: 13, cn: '死神', en: 'Death', kw: '要结束一段', kwR: '拖着不断',
    u: '某个做法或某段关系要结束，才腾得出位置给新的。',
    r: '明知道该断还在拖，可变化其实已经发生了。' },
  { num: 14, cn: '节制', en: 'Temperance', kw: '兑着用', kwR: '比例失调',
    u: '两样东西兑着用，这一张里用量比选择更重要。',
    r: '比例已经失调了，多半是在赶进度时把质量掺薄了。' },
  { num: 15, cn: '恶魔', en: 'The Devil', kw: '被绑着', kwR: '开始松手',
    u: '有个让你离不开的东西在替你分配时间，先认出它是哪个。',
    r: '已经意识到被绑住、开始松手；也可能是换了一种更好看的绑法。' },
  { num: 16, cn: '高塔', en: 'The Tower', kw: '地基是假设', kwR: '在里面等塌',
    u: '一直靠假设撑着的那块地方，这次会塌给你看。',
    r: '塌得比想象轻；或者是你已经待在里面对着裂缝不动。' },
  { num: 17, cn: '星星', en: 'The Star', kw: '恢复期', kwR: '看不见意义',
    u: '恢复期，方向是看得见的，先把最小的那个承诺守住。',
    r: '暂时看不见意义，别在低谷期定长期目标。' },
  { num: 18, cn: '月亮', en: 'The Moon', kw: '想象在补空', kwR: '误会退去',
    u: '信息不足的部分被想象填满了，今晚的判断不适合落地。',
    r: '误会在退，实情开始露头，可以拿一句话去当面对一下。' },
  { num: 19, cn: '太阳', en: 'The Sun', kw: '可以直说', kwR: '被挡了一下',
    u: '清楚、公开、可以直接说的顺利，不用藏着推进。',
    r: '有东西挡住了一会儿，进度不如表面看着好看。' },
  { num: 20, cn: '审判', en: 'Judgement', kw: '重新评估', kwR: '自我审判',
    u: '旧事被重新提出来评估，是清理和交代的时候。',
    r: '不肯认账，或者在别人没判你之前先把自己判完了。' },
  { num: 21, cn: '世界', en: 'The World', kw: '收口', kwR: '差最后一步',
    u: '一个循环真的合上了，这一段可以公开宣布结束。',
    r: '还差最后一步收尾；或者不愿承认已经结束了。' }
]

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI']

function majorCard(m) {
  return {
    id: `major-${m.num}`,
    arcana: 'major',
    suit: null,
    num: m.num,
    label: ROMAN[m.num],
    name: m.cn,
    en: m.en,
    wx: null,
    el: null,
    domain: '命运的主线',
    field: '这件事的性质',
    upright: m.u,
    reversed: m.r,
    kwUp: m.kw,
    kwRev: m.kwR
  }
}

function minorCard(suit, rank) {
  const fill = (t) => t.replace(/\{d\}/g, suit.domain)
  return {
    id: `${suit.key}-${rank.key}`,
    arcana: 'minor',
    suit: suit.key,
    rank: rank.key,
    num: rank.num,
    label: rank.label,
    name: `${suit.cn}${rank.label}`,
    en: `${rank.key === 'ace' ? 'Ace' : rank.key === 'page' ? 'Page' : rank.key === 'knight' ? 'Knight' : rank.key === 'queen' ? 'Queen' : 'King'} of ${suit.en}`,
    wx: suit.wx,
    el: suit.el,
    domain: suit.domain,
    field: suit.field,
    upright: fill(rank.u),
    reversed: fill(rank.r),
    kwUp: `${rank.kw}·${suit.cn}`,
    kwRev: `${rank.kwR}·${suit.cn}`
  }
}

export const DECK = [...MAJORS.map(majorCard), ...SUIT_LIST.flatMap((s) => RANKS.map((r) => minorCard(s, r)))]

export const DECK_SIZE = DECK.length

export function cardById(id) {
  return DECK.find((c) => c.id === id) || null
}

/** 花色在五行上的取象，给「命盘呼应」用 */
export function wxOf(card) {
  return card.wx || '中宫'
}

/** 小牌数字与五行生成数（河图）撞上了就多算一分权重，纯彩蛋 */
export function numberHint(card) {
  if (card.arcana !== 'minor' || card.num > 10) return ''
  const map = { 木: [3, 8], 火: [2, 7], 土: [5, 10], 金: [4, 9], 水: [1, 6] }
  const hit = (map[card.wx] || []).includes(card.num)
  return hit ? `${card.num} 与${card.wx}的生成数相合` : ''
}

export default DECK
