/**
 * 生成暗色模式的星野背景（两张 SVG：远景密星 + 近景亮星）。
 * 固定种子，重复运行结果一致；星点位置随机但资源本身静态，不在浏览器里逐帧计算。
 * 用法：node scripts/gen-starfield.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets')

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TINT = ['#ffffff', '#ffffff', '#ffffff', '#dfe9ff', '#ffe9c4']

function star(seed, count, rMin, rMax, oMin, oMax, glowEvery, spikeEvery) {
  const r = rng(seed)
  const parts = []
  for (let i = 0; i < count; i++) {
    const x = +(r() * 1600).toFixed(1)
    const y = +(r() * 1000).toFixed(1)
    const rad = +(rMin + r() * (rMax - rMin)).toFixed(2)
    const op = +(oMin + r() * (oMax - oMin)).toFixed(2)
    const fill = TINT[Math.floor(r() * TINT.length)]
    if (glowEvery && i % glowEvery === 0) {
      parts.push(`<circle cx="${x}" cy="${y}" r="${(rad * 4).toFixed(1)}" fill="${fill}" opacity="${(op * 0.07).toFixed(3)}"/>`)
    }
    parts.push(`<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" opacity="${op}"/>`)
    if (spikeEvery && i % spikeEvery === 0) {
      const len = rad * 5
      const h = (v) => v.toFixed(1)
      parts.push(
        `<path d="M${h(x - len)} ${y}H${h(x + len)}M${x} ${h(y - len)}V${h(y + len)}" stroke="${fill}" stroke-width="0.6" opacity="${(op * 0.5).toFixed(3)}"/>`
      )
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">${parts.join('')}</svg>\n`
}

fs.mkdirSync(OUT, { recursive: true })
const files = [
  ['stars-far.svg', star(20261119, 420, 0.35, 0.95, 0.16, 0.5, 0, 0)],
  ['stars-near.svg', star(91337, 52, 0.9, 2.2, 0.45, 0.95, 7, 13)]
]
for (const [name, svg] of files) {
  fs.writeFileSync(path.join(OUT, name), svg, 'utf8')
  console.log(name, (svg.length / 1024).toFixed(1) + ' KB')
}
