import assert from 'node:assert/strict'
import { buildChart, dayInfo } from '../server/lib/chart.js'
import { todayStr, solarToLunar, lunarToSolar, validateSolarDate, validateLunarDate } from '../server/lib/astro.js'
import { cleanPerson, routes, today } from '../server/handlers.js'
import { GAN, ZHI } from '../server/lib/ganzhi.js'
import { Solar } from 'lunar-typescript'

let passed = 0
function check(name, fn) {
  fn()
  passed++
}

const lunarCases = [
  [1900, 1, 31, 1900, 1, 1],
  [1917, 3, 23, 1917, -2, 1],
  [1922, 6, 25, 1922, -5, 1],
  [2023, 3, 22, 2023, -2, 1],
  [2024, 2, 10, 2024, 1, 1],
  [2033, 12, 22, 2033, -11, 1]
]

for (const [sy, sm, sd, ly, lm, ld] of lunarCases) {
  check(`公历转农历 ${sy}-${sm}-${sd}`, () => {
    const lunar = solarToLunar(sy, sm, sd)
    assert.deepEqual([lunar.year, lunar.month, lunar.day], [ly, lm, ld])
  })
  check(`农历转公历 ${ly}-${lm}-${ld}`, () => {
    assert.deepEqual(lunarToSolar(ly, lm, ld), { year: sy, month: sm, day: sd })
  })
}

check('公历闰日 2000-02-29 合法', () => validateSolarDate(2000, 2, 29))
for (const [year, month, day] of [[2023, 2, 29], [1900, 2, 29], [2100, 2, 29]]) {
  check(`公历非法日期 ${year}-${month}-${day} 被拒绝`, () => {
    assert.throws(() => validateSolarDate(year, month, day), /没有/)
  })
}

check('农历大月 2024 年二月三十合法', () => validateLunarDate(2024, 2, 30))
check('农历小月 2023 年闰二月只有二十九天', () => {
  assert.throws(() => validateLunarDate(2023, -2, 30), /不合法|不存在/)
})
check('农历不存在的闰月被拒绝', () => {
  assert.throws(() => validateLunarDate(2024, -2, 1), /不合法|不存在/)
})
check('农历不存在的日期被拒绝', () => {
  assert.throws(() => validateLunarDate(2024, 4, 31), /不合法|不存在/)
})

check('北京时间凌晨仍按中国日期', () => {
  assert.equal(todayStr(new Date('2026-11-26T16:30:00Z')), '2026-11-27')
  assert.equal(today(new Date('2026-11-26T16:30:00Z')), '2026-11-27')
})

check('建档拒绝小数日期', () => {
  assert.throws(() => cleanPerson({ name: '校验', calendarType: 'solar', birth: { year: 2000, month: 1, day: 1.5 } }), /整数|没有/)
})
check('建档拒绝不存在的农历日期', () => {
  assert.throws(() => cleanPerson({ name: '校验', calendarType: 'lunar', birth: { year: 2024, month: 4, day: 31 } }), /不合法|不存在/)
})
check('建档拒绝小数时辰', () => {
  assert.throws(() => cleanPerson({ name: '校验', calendarType: 'solar', birth: { year: 2000, month: 1, day: 1, hour: 12.5 } }), /时间不合法/)
})

check('历法转换拒绝未知模式', () => {
  const route = routes.find((r) => r.p === '/calendar/convert')
  assert.throws(() => route.h({ body: { mode: 'unknown', year: 2024, month: 1, day: 1 } }), /不支持/)
})
check('黄历拒绝不存在的公历日期', () => {
  assert.throws(() => dayInfo('2100-02-29'), /没有/)
})

const chart = (birth, extra = {}, options = { sect: 2 }) => buildChart({
  name: '校验',
  gender: 'male',
  calendarType: 'solar',
  birth,
  ...extra
}, options)
const pillars = (c) => c.pillars.map((p) => p.ganZhi).join(' ')

check('已知四柱 2000-01-01 12:00', () => {
  assert.equal(pillars(chart({ year: 2000, month: 1, day: 1, hour: 12, minute: 0 })), '己卯 丙子 戊午 戊午')
})
check('立春前年柱月柱不提前切换', () => {
  assert.equal(pillars(chart({ year: 2024, month: 2, day: 4, hour: 12, minute: 0 })), '癸卯 乙丑 戊戌 戊午')
})
check('立春后年柱月柱切换', () => {
  assert.equal(pillars(chart({ year: 2024, month: 2, day: 4, hour: 17, minute: 0 })), '甲辰 丙寅 戊戌 辛酉')
})
check('惊蛰前月柱不提前切换', () => {
  assert.equal(pillars(chart({ year: 2024, month: 3, day: 5, hour: 9, minute: 0 })), '甲辰 丙寅 戊辰 丁巳')
})
check('惊蛰后月柱切换', () => {
  assert.equal(pillars(chart({ year: 2024, month: 3, day: 5, hour: 11, minute: 0 })), '甲辰 丁卯 戊辰 戊午')
})
check('夜子时不换日柱流派', () => {
  assert.equal(pillars(chart({ year: 2024, month: 2, day: 4, hour: 23, minute: 30 }, {}, { sect: 2 })), '甲辰 丙寅 戊戌 甲子')
})
check('夜子时换日柱流派', () => {
  assert.equal(pillars(chart({ year: 2024, month: 2, day: 4, hour: 23, minute: 30 }, {}, { sect: 1 })), '甲辰 丙寅 己亥 甲子')
})
check('出生时间不确定时按午时占位', () => {
  const c = chart({ year: 2000, month: 1, day: 1, hour: 4, minute: 0 }, { birthTimeKnown: false })
  assert.equal(c.birthUsed.hour, 12)
  assert.equal(c.birthUsed.minute, 0)
  assert.ok(c.resolutionNotes.some((n) => n.includes('午时 12:00')))
})

check('日柱与儒略日公式批量一致', () => {
  for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2100, 11, 31); t += 97 * 86400000) {
    const date = new Date(t)
    const jdn = Math.floor(t / 86400000) + 2440588
    const index = (jdn + 49) % 60
    const expected = GAN[index % 10] + ZHI[index % 12]
    const ec = Solar.fromYmd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()).getLunar().getEightChar()
    ec.setSect(2)
    assert.equal(ec.getDay(), expected)
  }
})

console.log(`核心历法检查通过：${passed} 项`)
