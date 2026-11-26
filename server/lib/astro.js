import { Solar, Lunar } from 'lunar-typescript'

const TWO_PI = Math.PI * 2

function dateError(message) {
  return Object.assign(new Error(message), { status: 400 })
}

export function validateSolarDate(year, month, day) {
  if (![year, month, day].every(Number.isInteger)) throw dateError('公历日期必须是整数')
  if (year < 1900 || year > 2100) throw dateError('年份需在 1900–2100 之间')
  if (month < 1 || month > 12) throw dateError('公历月份不合法')
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (day < 1 || day > maxDay) throw dateError(`${year} 年 ${month} 月没有 ${day} 日`)
}

export function validateLunarDate(year, month, day) {
  if (![year, month, day].every(Number.isInteger)) throw dateError('农历日期必须是整数')
  if (year < 1900 || year > 2100) throw dateError('农历年份需在 1900–2100 之间')
  if (month === 0 || Math.abs(month) > 12 || day < 1 || day > 30) throw dateError('农历日期不合法')
  let lunar
  try {
    lunar = Lunar.fromYmdHms(year, month, day, 12, 0, 0)
  } catch {
    throw dateError('农历日期不存在，请检查该年是否有此闰月及当月天数')
  }
  const back = lunar.getSolar().getLunar()
  if (back.getYear() !== year || back.getMonth() !== month || back.getDay() !== day) {
    throw dateError('农历日期不存在，请检查该年是否有此闰月及当月天数')
  }
  return lunar
}

export function validateClock(hour, minute) {
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw dateError('出生时间不合法')
  }
}

/** NOAA 均时差近似，返回分钟 */
export function equationOfTimeMinutes(year, month, day, hour = 12) {
  const start = Date.UTC(year, 0, 1)
  const now = Date.UTC(year, month - 1, day, hour)
  const doy = (now - start) / 86400000
  const g = (TWO_PI / 365) * (doy - 1 + (hour - 12) / 24)
  return (
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g))
  )
}

/**
 * 真太阳时 = 北京时间 + 4 分钟 ×（当地经度 − 中央经线）+ 均时差
 * 未填经度时原样返回。
 */
export function toTrueSolarTime({ year, month, day, hour, minute }, longitude, centralMeridian = 120) {
  if (typeof longitude !== 'number' || Number.isNaN(longitude)) {
    return { datetime: `${year}-${month}-${day} ${hour}:${minute}`, longitudeOffset: 0, eot: 0, totalMinutes: 0, applied: false }
  }
  const longitudeOffset = (longitude - centralMeridian) * 4
  const eot = equationOfTimeMinutes(year, month, day, hour + minute / 60)
  const total = longitudeOffset + eot
  const d = new Date(Date.UTC(year, month - 1, day, hour, minute))
  d.setUTCMinutes(d.getUTCMinutes() + Math.round(total))
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    longitudeOffset: +longitudeOffset.toFixed(1),
    eot: +eot.toFixed(1),
    totalMinutes: +total.toFixed(1),
    applied: true
  }
}

export function solarFromInput({ year, month, day, hour = 0, minute = 0 }) {
  validateSolarDate(year, month, day)
  validateClock(hour, minute)
  return Solar.fromYmdHms(year, month, day, hour, minute, 0)
}

export function lunarFromYmd(year, month, day, hour = 0, minute = 0) {
  validateClock(hour, minute)
  validateLunarDate(year, month, day)
  return Lunar.fromYmdHms(year, month, day, hour, minute, 0)
}

export function lunarToSolar(year, month, day) {
  const lunar = validateLunarDate(year, month, day)
  const solar = lunar.getSolar()
  return { year: solar.getYear(), month: solar.getMonth(), day: solar.getDay() }
}

export function solarToLunar(year, month, day) {
  validateSolarDate(year, month, day)
  const lunar = Solar.fromYmd(year, month, day).getLunar()
  return {
    year: lunar.getYear(),
    month: lunar.getMonth(),
    day: lunar.getDay(),
    yearInChinese: lunar.getYearInChinese(),
    monthInChinese: lunar.getMonthInChinese(),
    dayInChinese: lunar.getDayInChinese(),
    isLeap: lunar.getMonth() < 0
  }
}

export function todayStr(date = new Date()) {
  return new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10)
}

export function parseDate(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number)
  validateSolarDate(year, month, day)
  return { year, month, day }
}

export function addDays(dateStr, n) {
  const { year, month, day } = parseDate(dateStr)
  const s = Solar.fromYmd(year, month, day).nextDays ? Solar.fromYmd(year, month, day).nextDays(n) : null
  if (s) return `${s.getYear()}-${String(s.getMonth()).padStart(2, '0')}-${String(s.getDay()).padStart(2, '0')}`
  const dt = new Date(Date.UTC(year, month - 1, day))
  dt.setUTCDate(dt.getUTCDate() + n)
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

export function daysInMonth(year, month) {
  validateSolarDate(year, month, 1)
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}
