/**
 * 抓取公共领域命理古籍原文，生成知识库种子语料。
 * 只保留古文原文与古人注文，剥离站点的现代简介、白话翻译与导航噪声。
 * 用法：node scripts/fetch-seed.mjs [slug...] [--install]
 *   --install 顺带把新文件写进本机典籍库（沿用 builtins 的 md5 命名，已存在的跳过）
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server', 'knowledge', 'seed')
const ORIGIN = 'http://www.quanxue.cn'

const BOOKS = [
  {
    slug: 'ditian',
    title: '滴天髓阐微',
    author: '（清）任铁樵',
    index: '/qt_mingxiang/ditianindex.html',
    // 只取论理篇目，命例篇目留给后面的通用抓取
    keep: [/ditian(0[3-9]|1[0-9]|2[0-9]|3[0-6])\.html$/]
  },
  {
    slug: 'sanming',
    title: '三命通会',
    author: '（明）万民英',
    index: '/qt_mingxiang/sanmingthindex.html',
    keep: null
  },
  {
    slug: 'yuanhai',
    title: '渊海子平',
    author: '（宋）徐大升 编',
    index: '/qt_mingxiang/yuanhaizpindex.html',
    keep: null
  },
  {
    slug: 'zhouyi',
    title: '周易',
    author: '（先秦）佚名',
    index: '/ct_rujia/zhouyiindex.html',
    // 单卦原文只有两三百字，沿用 300 字下限会漏掉升卦、兑卦
    minChars: 240,
    keep: null
  }
]

const MODERN_MARK = /白话|译文|翻译|点评|简析|解析|按：|小编|网站|购买|微信|公众号|版权|简介/

async function get(url, referer = ORIGIN + '/qt_mingxiang/') {
  const res = await fetch(url, { headers: { 'user-agent': UA, referer } })
  if (!res.ok) throw new Error(url + ' -> ' + res.status)
  const buf = Buffer.from(await res.arrayBuffer())
  let text = buf.toString('utf8')
  if (/<charset=["']?(gb2312|gbk|gb-2312)/i.test(text.slice(0, 600))) {
    text = new TextDecoder('gbk').decode(buf)
  }
  return text.replace(/^﻿/, '')
}

function strip(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h\d|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
}

function decode(t) {
  return t
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
}

function paragraphs(html) {
  const out = []
  const re = /<p([^>]*)>([\s\S]*?)<\/p>/gi
  let m
  while ((m = re.exec(html))) {
    const attrs = m[1] || ''
    const body = decode(strip(m[2])).replace(/\s+/g, ' ').trim()
    if (!body) continue
    if (MODERN_MARK.test(body) && !/氏曰|原注|注曰/.test(body)) continue
    out.push({ attrs, body, modern: /baihua|yiwenshifei|translation/i.test(attrs) })
  }
  return out
}

function titleFrom(html) {
  const m = html.match(/<title>([^<]+)<\/title>/i)
  const fromTitle = m ? decode(m[1]).split('|')[0].replace(/^\s*$/, '').trim() : ''
  // 站点部分书目的 <title> 是关键词堆叠，书名号缺失时改用页内 h1
  if (/》/.test(fromTitle)) return fromTitle
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  return (h1 ? decode(strip(h1[1])).replace(/\s+/g, ' ').trim() : '') || fromTitle
}

async function collect(book, limit) {
  const referer = ORIGIN + book.index
  const indexHtml = await get(ORIGIN + book.index, referer)
  const links = [...indexHtml.matchAll(/href="([^"]+\.html)"/g)]
    .map((m) => m[1])
    .filter((h) => !/index/i.test(h))
    .map((h) => (h.startsWith('http') ? h : h.startsWith('/') ? ORIGIN + h : ORIGIN + book.index.replace(/[^/]+$/, '') + h))
    .filter((h) => (book.keep ? book.keep.some((r) => r.test(h)) : true))
  const uniq = [...new Set(links)].slice(0, limit)
  const files = []
  for (const url of uniq) {
    let html
    try {
      html = await get(url, referer)
    } catch (e) {
      console.log('  跳过', url, e.message)
      continue
    }
    const title = titleFrom(html) || path.basename(url, '.html')
    const paras = paragraphs(html)
      .filter((p) => !p.modern)
      .map((p) => p.body)
      .filter((t) => t.length >= 8)
    if (paras.length < 2) continue
    const bodyText = paras.join('\n\n')
    if (bodyText.length < (book.minChars || 300)) continue
    const name = book.slug + '-' + path.basename(url, '.html').replace(/[^a-z0-9.\-]/gi, '') + '.txt'
    const source = `${url} · ${book.author}·公共领域古籍原文`
    const content = `# ${title}\n来源: ${source}\n\n${bodyText}\n`
    files.push({ name, content, title, source, text: bodyText, chars: bodyText.length })
    console.log(`  ${name}  ${bodyText.length} 字  ${title}`)
  }
  return files
}

fs.mkdirSync(OUT, { recursive: true })
const argv = process.argv.slice(2)
const install = argv.includes('--install')
const only = argv.filter((a) => !a.startsWith('--'))
const limits = { ditian: 34, sanming: 30, yuanhai: 18, zhouyi: 70 }
const store = install ? await import('../server/lib/store.js') : null
if (install) store.ensureDirs()
for (const book of BOOKS) {
  if (only.length && !only.includes(book.slug)) continue
  console.log('==', book.title)
  const files = await collect(book, limits[book.slug] || 12)
  for (const f of files) fs.writeFileSync(path.join(OUT, f.name), f.content, 'utf8')
  if (!install) continue
  let added = 0
  const now = new Date().toISOString()
  for (const f of files) {
    // 与 rag.ensureSeedDocs 同一套 id 规则，保证本机与全新安装的出处一致
    const id = 'builtin-' + crypto.createHash('md5').update(f.name).digest('hex').slice(0, 10)
    if (store.readKnowledgeDoc(id)) continue
    store.writeKnowledgeDoc({ id, title: f.title, source: f.source, builtin: true, text: f.text, createdAt: now, updatedAt: now })
    added++
  }
  console.log(`  已装入本机典籍库 ${added} 篇（跳过已存在 ${files.length - added} 篇）`)
}
const all = fs.readdirSync(OUT).filter((f) => f.endsWith('.txt'))
const total = all.reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0)
console.log(`完成：${all.length} 个文件，共 ${(total / 1024).toFixed(0)} KB`)
