/**
 * 模拟浏览器（window shim + 临时目录）验证：预设人物与网页版默认服务商。
 * 运行：node dev/web-sim-check.mjs
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

globalThis.window = {}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buyun-websim-'))
process.env.BUYUN_DATA_DIR = dir

const { handle } = await import('../server/handlers.js')
const { chatConfig } = await import('../server/lib/ai.js')

const out = []
let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  out.push(`${ok ? '通过' : '失败'}  ${name}${extra ? '  ' + extra : ''}`)
}

const now = new Date()
const boot = await handle('GET', '/bootstrap')
const person = boot.people?.[0]
check('首次打开有预设人物', person?.name === '小团子', person?.name || '')
check('生日取当下', person?.birth?.year === now.getFullYear() && person?.birth?.month === now.getMonth() + 1 && person?.birth?.day === now.getDate(), JSON.stringify(person?.birth))
check('默认选中预设人物', boot.activePersonId === person?.id)
check('网页版默认服务商是 DeepSeek 官方', boot.settings?.ai?.provider === 'deepseek', boot.settings?.ai?.provider)
check('旧 Openference 服务商已移除', !boot.providers?.some((p) => p.id === 'openference'))
check('无密钥也视为可用（走代理）', boot.aiReady === true, String(boot.aiReady))
const cfg = chatConfig(boot.settings)
check('代理走同源函数路径', cfg.baseURL === '/functions/v1/app', cfg.baseURL)
check('默认模型正确', cfg.model === 'deepseek-chat', cfg.model)

// 删掉预设人物后，不应再次自动补回（规范只做一次）
const daily = await handle('GET', '/fortune/daily', { query: { personId: person.id, date: '2026-11-19' } })
check('预设人物可正常出运势', typeof daily?.overall?.score === 'number', String(daily?.overall?.score))

const kg = await handle('GET', '/knowledge/status')
check('内置典籍已就绪', (kg?.docCount || 0) > 100, `docCount=${kg?.docCount}`)

await handle('DELETE', `/people/${person.id}`)
const boot2 = await handle('GET', '/bootstrap')
check('删除后不自动重建', (boot2.people || []).length === 0)

fs.rmSync(dir, { recursive: true, force: true })
console.log(out.join('\n'))
console.log(`\n共 ${out.length} 例，失败 ${failed} 例`)
process.exit(failed ? 1 : 0)