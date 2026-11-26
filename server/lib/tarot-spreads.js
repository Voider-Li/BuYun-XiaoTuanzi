/**
 * 牌阵定义：牌阵决定「每张牌在回答什么」，位置含义优先于牌义。
 * lens 是解读视角标签，写解读时先说视角再说牌，能有效避免把每张牌都念成性格描述。
 */

export const LENSES = {
  mirror: { key: 'mirror', label: '镜子', note: '照见你自己在这件事里的位置' },
  window: { key: 'window', label: '窗户', note: '照见对方、或你控制不了的那一侧' },
  door: { key: 'door', label: '门', note: '照见你下一步推得开的那一处' },
  anchor: { key: 'anchor', label: '锚', note: '照见已经定下来、不必再怀疑的部分' }
}

export const SPREADS = [
  {
    key: 'single',
    label: '单张·今日指引',
    count: 1,
    hint: '只想今天要往哪边使劲',
    needs: '时间范围明确的小事',
    example: '今天这场汇报我该注意什么？',
    match: ['今天', '今日', '现在', '要不要', '注意'],
    positions: [
      { key: 'core', label: '一句话', ask: '今天这件事最该抓住的那一点', lens: 'anchor' }
    ]
  },
  {
    key: 'triangle',
    label: '圣三角·时间流',
    count: 3,
    hint: '一件事怎么走到今天、往下会去哪',
    needs: '有过程的问题',
    example: '我和他这三个月的僵局会怎么发展？',
    match: ['发展', '怎么', '为什么', '过去', '将来', '会不会', '走势'],
    positions: [
      { key: 'past', label: '来路', ask: '把局面带到今天的那个原因', lens: 'mirror' },
      { key: 'now', label: '当下', ask: '此刻真实的状态，不含期待', lens: 'anchor' },
      { key: 'ahead', label: '走向', ask: '按现在的做法继续走，最可能落到的结果', lens: 'door' }
    ]
  },
  {
    key: 'block',
    label: '破局·处境阻碍建议',
    count: 3,
    hint: '卡住了，想知道卡在哪、怎么办',
    needs: '需要行动方案的问题',
    example: '项目一直推不动，卡点在哪？',
    match: ['卡', '阻碍', '怎么办', '推不动', '解决', '建议', '如何'],
    positions: [
      { key: 'situation', label: '处境', ask: '现在的实际情况，剥掉情绪之后', lens: 'anchor' },
      { key: 'obstacle', label: '障碍', ask: '真正的卡点，往往不是你以为的那个', lens: 'mirror' },
      { key: 'action', label: '下手处', ask: '最小但有效的那个动作', lens: 'door' }
    ]
  },
  {
    key: 'heart',
    label: '关系三角·你 对方 关系',
    count: 3,
    hint: '看两个人各自的状态和中间的场',
    needs: '关系类问题（不替对方做决定）',
    example: '我们最近为什么说话就冲？',
    match: ['他', '她', '对方', '感情', '关系', '朋友', '同事', '暧昧', '分手', '复合', '和 TA'],
    positions: [
      { key: 'you', label: '你的位置', ask: '你在这段关系里真实的状态', lens: 'mirror' },
      { key: 'them', label: '对方的位置', ask: '对方那边的状态（只能看气氛，不能读心）', lens: 'window' },
      { key: 'between', label: '你们之间', ask: '这段关系本身正在往哪边走', lens: 'anchor' }
    ]
  },
  {
    key: 'yesno',
    label: '是·否·关键影响',
    count: 3,
    hint: '能回答「能不能」的问题，取多数',
    needs: '可用「是否」开头的问题',
    example: '这个 offer 我接下合适吗？',
    match: ['能不能', '可不可以', '合不合适', '合适吗', '该不该', '是否', '行不行', '行吗', '能成吗', '吗'],
    verdict: true,
    positions: [
      { key: 'yes', label: '支持的一面', ask: '这件事里对你有利的因素', lens: 'door' },
      { key: 'no', label: '反对的一面', ask: '这件事里会拖住你的因素', lens: 'mirror' },
      { key: 'key', label: '关键影响', ask: '决定成败的那一个变量', lens: 'anchor' }
    ]
  },
  {
    key: 'choice',
    label: '二选一·两条路',
    count: 6,
    hint: '两个具体选项之间怎么挑',
    needs: '两个以上明确选项',
    example: '留在现单位，还是去那家新的？',
    match: ['还是', '选哪个', '两个', '二选一', '取舍', '要不要跳'],
    positions: [
      { key: 'now', label: '当下处境', ask: '你做选择之前的真实位置', lens: 'anchor' },
      { key: 'aPath', label: '选 A 的路', ask: '走第一条路最典型的样子', lens: 'door' },
      { key: 'aCost', label: 'A 的代价', ask: '第一条路要付的那笔账', lens: 'mirror' },
      { key: 'bPath', label: '选 B 的路', ask: '走第二条路最典型的样子', lens: 'door' },
      { key: 'bCost', label: 'B 的代价', ask: '第二条路要付的那笔账', lens: 'mirror' },
      { key: 'result', label: '落点', ask: '半年后回头看，哪条更立得住', lens: 'anchor' }
    ]
  },
  {
    key: 'celtic',
    label: '凯尔特十字·十宫',
    count: 10,
    hint: '想把一件事里里外外摊开看',
    needs: '重要且复杂，需要安静读半小时',
    example: '这段事业转折期的全貌是什么？',
    match: ['全貌', '详细', '整体', '事业', '转折', '分析一下', '里里外外'],
    positions: [
      { key: 'present', label: '现状', ask: '此刻的核心局面', lens: 'anchor' },
      { key: 'cross', label: '横跨', ask: '横在路上的那股力', lens: 'mirror' },
      { key: 'crown', label: '意识层', ask: '你清楚想要的目标', lens: 'door' },
      { key: 'root', label: '根基', ask: '水面下一直起作用的原因', lens: 'mirror' },
      { key: 'past', label: '刚过去', ask: '正在退场的这一段', lens: 'window' },
      { key: 'future', label: '将至', ask: '按当前轨迹会来的那一步', lens: 'door' },
      { key: 'self', label: '你的姿态', ask: '你在这件事里采取的态度', lens: 'mirror' },
      { key: 'env', label: '环境', ask: '周围的人和条件实际给的支持或压力', lens: 'window' },
      { key: 'hope', label: '希望与恐惧', ask: '你怕的和盼的其实是同一件事', lens: 'mirror' },
      { key: 'outcome', label: '结果', ask: '所有线头最后拧成的样子', lens: 'anchor' }
    ]
  }
]

/** 问题命中多个牌阵时的取舍：越特指的牌阵越该赢，圣三角兜底 */
const PRIORITY = { yesno: 6, choice: 6, heart: 5, single: 5, block: 4, triangle: 3, celtic: 2 }
for (const s of SPREADS) s.priority = PRIORITY[s.key] || 0

export function spreadByKey(key) {
  return SPREADS.find((s) => s.key === key) || SPREADS[1]
}

export function lensOf(pos) {
  return LENSES[pos.lens] || LENSES.anchor
}

export default SPREADS
