export const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export const GAN_WX = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水'
};
export const ZHI_WX = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水'
};
export const GAN_YANG = {
  甲: true, 乙: false, 丙: true, 丁: false, 戊: true, 己: false, 庚: true, 辛: false, 壬: true, 癸: false
};
export const ZHI_YANG = {
  子: true, 丑: false, 寅: true, 卯: false, 辰: true, 巳: false,
  午: true, 未: false, 申: true, 酉: false, 戌: true, 亥: false
};
export const WX_LIST = ['木', '火', '土', '金', '水'];
export const WX_SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
export const WX_KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export const ZHI_HIDE = {
  子: ['癸'],
  丑: ['己', '癸', '辛'],
  寅: ['甲', '丙', '戊'],
  卯: ['乙'],
  辰: ['戊', '乙', '癸'],
  巳: ['丙', '戊', '庚'],
  午: ['丁', '己'],
  未: ['己', '丁', '乙'],
  申: ['庚', '壬', '戊'],
  酉: ['辛'],
  戌: ['戊', '辛', '丁'],
  亥: ['壬', '甲']
};
export const HIDE_WEIGHT = [1, 0.55, 0.3];

export const SHENGXIAO = {
  子: '鼠', 丑: '牛', 寅: '虎', 卯: '兔', 辰: '龙', 巳: '蛇',
  午: '马', 未: '羊', 申: '猴', 酉: '鸡', 戌: '狗', 亥: '猪'
};

export const CHONG = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
export const LIU_HE = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
export const LIU_HE_WX = { 子丑: '土', 寅亥: '木', 卯戌: '火', 辰酉: '金', 巳申: '水', 午未: '土' };
export const HAI = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' };
export const SAN_HE = [
  { zhis: ['申', '子', '辰'], wx: '水' },
  { zhis: ['亥', '卯', '未'], wx: '木' },
  { zhis: ['寅', '午', '戌'], wx: '火' },
  { zhis: ['巳', '酉', '丑'], wx: '金' },
  { zhis: ['辰', '戌', '丑', '未'], wx: '土' }
];
export const SAN_HUI = [
  { zhis: ['寅', '卯', '辰'], wx: '木' },
  { zhis: ['巳', '午', '未'], wx: '火' },
  { zhis: ['申', '酉', '戌'], wx: '金' },
  { zhis: ['亥', '子', '丑'], wx: '水' }
];
export const SAN_XING = [['寅', '巳', '申'], ['丑', '戌', '未']];
export const XIANG_XING = [['子', '卯']];
export const ZI_XING = ['辰', '午', '酉', '亥'];
export const GAN_HE = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
export const GAN_HE_WX = { 甲己: '土', 乙庚: '金', 丙辛: '水', 丁壬: '木', 戊癸: '火' };
export const GAN_CHONG = { 甲: '庚', 庚: '甲', 乙: '辛', 辛: '乙', 丙: '壬', 壬: '丙', 丁: '癸', 癸: '丁' };

export const CHANG_SHENG_STATES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
const CHANG_SHENG_START = { 木: '亥', 火: '寅', 土: '寅', 金: '巳', 水: '申' };
const STRONG_STATES = ['长生', '冠带', '临官', '帝旺'];

export const XUN_KONG = ['戌亥', '申酉', '午未', '辰巳', '寅卯', '子丑'];

export const TAO_HUA = { 申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
export const YI_MA = { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
export const HUA_GAI = { 申: '辰', 子: '辰', 辰: '辰', 寅: '戌', 午: '戌', 戌: '戌', 巳: '丑', 酉: '丑', 丑: '丑', 亥: '未', 卯: '未', 未: '未' };
export const JIANG_XING = { 申: '子', 子: '子', 辰: '子', 寅: '午', 午: '午', 戌: '午', 巳: '酉', 酉: '酉', 丑: '酉', 亥: '卯', 卯: '卯', 未: '卯' };
export const JIE_SHA = { 申: '巳', 子: '巳', 辰: '巳', 寅: '亥', 午: '亥', 戌: '亥', 巳: '寅', 酉: '寅', 丑: '寅', 亥: '申', 卯: '申', 未: '申' };
export const ZAI_SHA = { 申: '午', 子: '午', 辰: '午', 寅: '子', 午: '子', 戌: '子', 巳: '卯', 酉: '卯', 丑: '卯', 亥: '酉', 卯: '酉', 未: '酉' };
export const WANG_SHEN = { 申: '亥', 子: '亥', 辰: '亥', 寅: '巳', 午: '巳', 戌: '巳', 巳: '申', 酉: '申', 丑: '申', 亥: '寅', 卯: '寅', 未: '寅' };
export const TIAN_YI = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 壬: ['卯', '巳'], 癸: ['卯', '巳'], 辛: ['寅', '午'] };
export const WEN_CHANG = { 甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申', 己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯' };
export const YANG_REN = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
export const LU = { 甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
export const HONG_LUAN = { 子: '卯', 丑: '寅', 寅: '丑', 卯: '子', 辰: '亥', 巳: '戌', 午: '酉', 未: '申', 申: '未', 酉: '午', 戌: '巳', 亥: '辰' };
export const KUI_GANG = ['庚辰', '壬辰', '戊戌', '庚戌'];
export const SAN_QI = [
  { name: '天上三奇', seq: ['甲', '戊', '庚'] },
  { name: '地上三奇', seq: ['乙', '丙', '丁'] },
  { name: '人间三奇', seq: ['壬', '癸', '辛'] }
];

export const WX_COLOR = {
  木: { name: '青绿', hex: ['#3f8f5f', '#79c294'] },
  火: { name: '赤红', hex: ['#c8502e', '#e88a5a'] },
  土: { name: '黄褐', hex: ['#b8863b', '#dcbd82'] },
  金: { name: '素白', hex: ['#c9ccd2', '#eef1f5'] },
  水: { name: '玄黑', hex: ['#2f4a6d', '#5b83b0'] }
};
export const WX_NUMBER = { 木: [3, 8], 火: [2, 7], 土: [5, 10], 金: [4, 9], 水: [1, 6] };
export const WX_DIRECTION = { 木: '正东', 火: '正南', 土: '中央', 金: '正西', 水: '正北' };
export const WX_TRAIT = {
  木: '仁厚生发', 火: '礼明热情', 土: '信实承载', 金: '义果断决', 水: '智活通达'
};
export const WX_ORGAN = { 木: '肝胆、筋络', 火: '心脑、血脉', 土: '脾胃、肌肉', 金: '肺与呼吸道、皮肤', 水: '肾与泌尿、骨髓' };

export function ganzhiIndex(gz) {
  if (!gz || gz.length < 2) return -1;
  const g = GAN.indexOf(gz[0]);
  const z = ZHI.indexOf(gz[1]);
  if (g < 0 || z < 0) return -1;
  for (let i = 0; i < 60; i++) if (i % 10 === g && i % 12 === z) return i;
  return -1;
}

export function xunKong(gz) {
  const i = ganzhiIndex(gz);
  if (i < 0) return '';
  return XUN_KONG[Math.floor(i / 10)];
}

export function sheng(from, to) {
  return WX_SHENG[from] === to;
}

export function ke(from, to) {
  return WX_KE[from] === to;
}

/** 关系：同我 / 生我 / 我生 / 克我 / 我克 */
export function wxRelation(dayWx, otherWx) {
  if (dayWx === otherWx) return '同我';
  if (WX_SHENG[dayWx] === otherWx) return '我生';
  if (WX_SHENG[otherWx] === dayWx) return '生我';
  if (WX_KE[dayWx] === otherWx) return '我克';
  if (WX_KE[otherWx] === dayWx) return '克我';
  return '同我';
}

const SHI_SHEN_MAP = {
  同我: { same: '比肩', diff: '劫财' },
  我生: { same: '食神', diff: '伤官' },
  生我: { same: '偏印', diff: '正印' },
  我克: { same: '偏财', diff: '正财' },
  克我: { same: '七杀', diff: '正官' }
};

export function shiShen(dayGan, otherGan) {
  if (!dayGan || !otherGan) return '';
  const rel = wxRelation(GAN_WX[dayGan], GAN_WX[otherGan]);
  return SHI_SHEN_MAP[rel][GAN_YANG[dayGan] === GAN_YANG[otherGan] ? 'same' : 'diff'];
}

export function shiShenOfGan(dayGan, gan) {
  return shiShen(dayGan, gan);
}

/** 日主在某一地支的十二长生状态 */
export function changSheng(dayGan, zhi) {
  const wx = GAN_WX[dayGan];
  const start = CHANG_SHENG_START[wx];
  const offset = ZHI.indexOf(zhi) - ZHI.indexOf(start);
  const steps = GAN_YANG[dayGan] ? offset : -offset;
  return CHANG_SHENG_STATES[((steps % 12) + 12) % 12];
}

export function isStrongState(state) {
  return STRONG_STATES.includes(state);
}

export function relationWeight(dayGan, otherGan) {
  const ss = shiShen(dayGan, otherGan);
  if (ss === '比肩') return 1;
  if (ss === '劫财') return 0.85;
  if (ss === '正印' || ss === '偏印') return 0.9;
  if (ss === '食神' || ss === '伤官') return -0.7;
  if (ss === '正财' || ss === '偏财') return -0.8;
  return -1;
}

export function zhiRelation(a, b) {
  const out = [];
  if (!a || !b) return out;
  if (CHONG[a] === b) out.push('六冲');
  else if (LIU_HE[a] === b) out.push('六合');
  else if (HAI[a] === b) out.push('六害');
  if (a === b && ZI_XING.includes(a)) out.push('自刑');
  if (a === b && !ZI_XING.includes(a)) out.push('伏吟');
  for (const group of SAN_XING) {
    if (group.includes(a) && group.includes(b) && a !== b) out.push('三刑');
  }
  for (const group of XIANG_XING) {
    if (group.includes(a) && group.includes(b) && a !== b) out.push('相刑');
  }
  return out;
}

export function heWx(a, b) {
  return LIU_HE_WX[[a, b].sort().join('')] || LIU_HE_WX[a + b] || '';
}

export function ganRelation(a, b) {
  const out = [];
  if (!a || !b) return out;
  if (GAN_HE[a] === b) out.push('天干五合');
  else if (GAN_CHONG[a] === b) out.push('天干相冲');
  return out;
}

export function sanHeJu(zhis) {
  const hits = [];
  for (const { zhis: group, wx } of SAN_HE) {
    const owned = group.filter((z) => zhis.includes(z));
    if (owned.length >= 2) hits.push({ wx, owned, full: owned.length === 3 });
  }
  return hits;
}

export function sanHuiJu(zhis) {
  const hits = [];
  for (const { zhis: group, wx } of SAN_HUI) {
    if (group.every((z) => zhis.includes(z))) hits.push({ wx, owned: group, full: true });
  }
  return hits;
}

export function monthSeason(zhi) {
  if (['寅', '卯', '辰'].includes(zhi)) return '春';
  if (['巳', '午', '未'].includes(zhi)) return '夏';
  if (['申', '酉', '戌'].includes(zhi)) return '秋';
  return '冬';
}

export function clamp(n, min = 0, max = 100) {
  return Math.max(min, Math.min(max, n));
}

export function starOf(score) {
  return clamp(Math.round(score / 20), 1, 5);
}

export function levelOf(score) {
  if (score >= 85) return '大吉';
  if (score >= 72) return '吉顺';
  if (score >= 55) return '平稳';
  if (score >= 42) return '有波折';
  return '诸事不宜';
}

export function todayScoreOf(score) {
  const n = clamp(Math.round(Number(score) || 0), 0, 100);
  if (n >= 85) return 5;
  if (n >= 72) return 4;
  if (n >= 55) return 3;
  if (n >= 40) return 2;
  return 1;
}

export function todayLevelOf(score) {
  const n = clamp(Math.round(Number(score) || 0), 0, 100);
  if (n >= 85) return '大吉大利';
  if (n >= 72) return '吉顺';
  if (n >= 55) return '平稳';
  if (n >= 40) return '小有波折';
  return '低迷';
}

export function dimensionLevelOf(score) {
  const n = clamp(Math.round(Number(score) || 0), 0, 100);
  if (n >= 95) return '极佳';
  if (n >= 85) return '很好';
  if (n >= 70) return '不错';
  if (n >= 50) return '正常';
  if (n >= 30) return '偏弱';
  return '低迷';
}

/** 稳定哈希：同一输入永远得到同一串伪随机序列，用于占位文案的可选池排序 */
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickSeeded(list, seed, count) {
  const arr = [...list];
  let s = hashSeed(String(seed));
  const out = [];
  const n = Math.min(count, arr.length);
  for (let i = 0; i < n; i++) {
    s = hashSeed(String(s) + i);
    const idx = s % arr.length;
    out.push(arr.splice(idx, 1)[0]);
  }
  return out;
}
