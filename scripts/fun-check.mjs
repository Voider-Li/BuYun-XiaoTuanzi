import { getPeople, getSettings, ensureDirs } from '../server/lib/store.js'
import { buildChart } from '../server/lib/chart.js'
import { dailyFun } from '../server/lib/fun.js'

ensureDirs()
const settings = getSettings()
const people = getPeople().items
if (!people.length) throw new Error('没有人物档案')

const dates = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22']
let bad = 0
const byKey = new Map()

for (const person of people.slice(0, 2)) {
  const chart = buildChart(person, { sect: 2, centralMeridian: 120 })
  console.log('\n#####', person.name || person.id, chart.dayMaster.name, '喜', chart.yongShen.xi.join(''), '忌', chart.yongShen.ji.join(''))
  for (const d of dates) {
    const r = dailyFun(chart, d, new Date(`${d}T14:30:00`))
    const json = JSON.stringify(r)
    const items = [...r.groups.flatMap((g) => g.items), r.headline.persona, r.headline.animal, r.headline.countdown]
    for (const it of [...r.groups.flatMap((g) => g.items), r.headline.persona, r.headline.animal]) {
      if (!byKey.has(it.key)) byKey.set(it.key, new Set())
      byKey.get(it.key).add(String(it.value))
    }
    const nullish = items.filter((it) => /undefined|NaN|\[object |（）|：\s*$|null/.test(JSON.stringify(it)))
    if (nullish.length) {
      bad++
      console.log('  !!', d, JSON.stringify(nullish, null, 0))
    }
    console.log(`  ${d} ${r.ganzhi} ${r.weekdayCn} ${r.shiShen}/${r.role} 组${r.groups.length} 项${items.length} 字${json.length}`)
    if (d === dates[0] || d === dates[3] || d === dates[5]) {
      console.log('    倒计时:', r.headline.countdown.label, r.headline.countdown.minutes + '分钟', r.headline.countdown.note)
      for (const g of r.groups) {
        console.log('   [' + g.label + ']')
        for (const it of g.items) console.log('    -', it.label, '→', it.value, '|', it.note)
      }
    }
  }
  // 全天一致性：同一天不同时刻，除倒计时外应完全相同
  const a = dailyFun(chart, '2026-11-19', new Date('2026-11-19T09:05:00'))
  const b = dailyFun(chart, '2026-11-19', new Date('2026-11-19T21:40:00'))
  const strip = (x) => JSON.stringify({ ...x, headline: { ...x.headline, countdown: null } })
  console.log('  全天一致:', strip(a) === strip(b) ? 'OK' : '不一致')
}
console.log('\n异常条目:', bad)
console.log('七日内的取值种类数（共 7 天）：')
console.log([...byKey].map(([k, v]) => `${k}=${v.size}`).join(' '))

// 造一个只存在内存里的第二命主，专门跑出土为取用的日子，检查方位不会写成「中央」
const extra = [
  { name: '测试·土用', gender: 'male', calendarType: 'solar', birth: { year: 1988, month: 10, day: 6, hour: 22, minute: 30 } },
  { name: '测试·水用', gender: 'female', calendarType: 'solar', birth: { year: 1995, month: 3, day: 15, hour: 4, minute: 10 } }
]
for (const p of extra) {
  const chart = buildChart(p, { sect: 2, centralMeridian: 120 })
  let hit = 0
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10)
    const r = dailyFun(chart, d, new Date(d + 'T13:00:00'))
    if (r.goodDir === '中央' || r.badDir === '中央') hit++
    if (/undefined|NaN/.test(JSON.stringify(r))) hit++
  }
  console.log(`${p.name}：日主${chart.dayMaster.name} 喜${chart.yongShen.xi.join('')} 忌${chart.yongShen.ji.join('')}，30 天里问题 ${hit}`)
}

// 手工把喜用改成土，命中没有土的日子也要给出可执行的方位
const tuchart = { ...buildChart(people[0], { sect: 2, centralMeridian: 120 }), yongShen: { xi: ['土'], ji: ['木'] } }
const dirs = new Set()
let dirBad = 0
for (let i = 0; i < 40; i++) {
  const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10)
  const r = dailyFun(tuchart, d, new Date(d + 'T13:00:00'))
  dirs.add(`${r.todayWx}→${r.goodDir}｜忌${r.avoidWx}→${r.badDir}`)
  if (r.goodDir === '中央' || r.badDir === '中央') dirBad++
}
console.log('土为取用时的方位：', [...dirs].sort().join('  '), '｜「中央」出现次数:', dirBad)



