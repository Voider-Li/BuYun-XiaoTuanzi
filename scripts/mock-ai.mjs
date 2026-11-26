/**
 * 本地 mock OpenAI 兼容服务，只用于联调 AI 路径（无需真实密钥）。
 * 用法：node scripts/mock-ai.mjs [port]
 */
import http from 'node:http'

const PORT = Number(process.argv[2] || 5199)
const uniqDates = (text) => [...new Set(String(text).match(/\d{4}-\d{2}-\d{2}/g) || [])]

function reply(model, messages) {
  if (model === 'bad-json') return '抱歉，我只能说几句人话，不会输出结构。'
  const user = String(messages?.at(-1)?.content || '')
  const system = String(messages.find((m) => m.role === 'system')?.content || '')
  const branch = user.includes('"overall"')
    ? 'daily'
    : user.includes('"overview"')
      ? 'monthly'
      : user.includes('日主旺衰')
        ? 'analysis'
        : user.includes('性格对照')
          ? 'synastry'
          : 'chat'
  console.log('[mock] branch=' + branch + ' lastLen=' + user.length + ' head=' + JSON.stringify(user.slice(0, 90)))

  if (user.includes(String.raw`"overall"`)) {
    return JSON.stringify({
      overall: { score: 78, summary: '今天适合把拖了几天的正事摊开来做，上午思路清楚，下午容易被人打断，重要的话趁早说。' },
      dims: {
        romance: { score: 64, text: '喜用到位，晚上的相处比白天自然，别把工作安排满，留一段空白给彼此。' },
        career: { score: 86, text: '表达宫被点亮，提案、汇报、争取资源都顺，材料写清楚就成功了一半。' },
        wealth: { score: 41, text: '进账平平，支出却容易失控，付款前默数三秒，能省下一笔不必要的开销。' },
        health: { score: 73, text: '精力前高后低，午后小睡十五分钟足够，别用咖啡硬撑到夜里。' }
      },
      yi: ['上午提交方案', '约人当面聊', '整理桌面与账目', '给长辈打个电话'],
      ji: ['临时改契约条款', '深夜复盘工作', '与人争口舌'],
      advice: '把最重要的一件事排在十点前处理，中午前给对方答复，晚上不谈钱也不谈条件，只谈感受。做到这三步，今天就算没白过。'
    })
  }

  if (user.includes('"overview": "100-140')) {
    const dates = uniqDates(user)
    return JSON.stringify({
      overview:
        '本月整体节奏是前紧后松。上旬事情多且杂，容易被临时插入的任务打乱；中旬开始运势回稳，适合推进需要连续投入的projects；下旬人际带来机会，也是全月最适合谈条件的一段。最该抓住的是月中那几天，把卡住的环节一次性打通。',
      weeks: [
        { summary: '第一周守成为主，把手上的坑填平，别新开战线，作息比效率更重要。' },
        { summary: '第二周适合推进旧项目，遇到的阻力多是流程问题，找对人就能解决。' },
        { summary: '第三周思路最清楚，重要决定放在这周，谈判、签约、表态都宜主动。' },
        { summary: '第四周人际转暖，机会多来自介绍与引荐，别拒绝临时约饭。' },
        { summary: '第五周收尾，把未结的账与承诺清点清楚，给下月留出余量。' }
      ],
      days: dates.map((date, i) => ({ date, note: ['宜推进正事', '防口舌，少辩解', '利合作洽谈', '宜静不宜动', '财运偏动，别冲动'][i % 5] })),
      advice: ['月中前完成最关键的一项交付', '下旬主动约一次行业饭局', '每周五清点一次支出', '作息固定，别连续熬夜']
    })
  }

  if (user.includes('## 日主旺衰')) {
    return [
      '## 日主旺衰',
      '【文言】日主戊土生于午月，火炎土燥，得令得地，印绶生扶太过，身强而气滞。',
      '【白话】你底子厚、扛得住事，但容易把压力往肚里咽，越扛越闷。命局偏燥，最需要的是疏泄而不是再补。',
      '',
      '## 格局',
      '【文言】印绶格用食伤泄秀，喜甲木疏土、庚辛金吐秀、壬癸水润泽，忌丙丁火再炎。',
      '【白话】格局走的是"以专业立身"一路，靠输出与作品被看见，不靠资历熬年头。',
      '',
      '## 用神',
      '【文言】用神取木，喜金水同来，忌火土叠见。木主疏达，金主裁断，水主流动。',
      '【白话】适合与环境、文本、流动性强的事务打交道；一旦环境固化、只讲资历，你的能量就会被压住。',
      '',
      '## 大运',
      '【文言】现行辛巳运，辛金吐秀而巳火藏刑，才思敏捷却暗耗精神，半途易生反复。',
      '【白话】这几年的关键词是"表达变现"，但容易想多做少。把计划拆成周粒度，进度才追得上想法。',
      '',
      '## 综合断语',
      '| 维度 | 文言 | 白话 |',
      '| --- | --- | --- |',
      '| 性格 | 土厚而滞，外静内躁 | 稳，但闷；不主动说，别人就以为你不在意 |',
      '| 事业 | 食伤吐秀，宜技艺立身 | 靠专业与作品说话，行政管理反而束缚你 |',
      '| 财运 | 财藏而库不开，动中取财 | 收入随项目波动，需要固定的储蓄机制 |',
      '| 婚姻 | 官星受制，晚成方固 | 感情里太讲道理，先接情绪再谈方案 |',
      '| 健康 | 火土偏燥，脾胃津液先伤 | 熬夜与久坐最伤你，夏天尤其注意补水 |',
      '',
      '## 综合建议',
      '1. 每天留一小时做不被打断的深工作，放在上午十点前。',
      '2. 环境上多接近水与绿色，办公桌朝北或东。',
      '3. 财务上先储蓄后消费，自动转走进账的三成。',
      '4. 关系里练习先复述对方的情绪，再给结论。',
      '5. 每年体检关注脾胃与睡眠，别把疲惫当常态。'
    ].join('\n')
  }

  if (user.includes('## 性格对照')) {
    const dates = uniqDates(user)
    return [
      '## 性格对照',
      '| 维度 | 甲方 | 乙方 | 差异与互补 |',
      '| --- | --- | --- | --- |',
      '| 核心特质 | 稳、慢热、责任驱动 | 快、直接、兴趣驱动 | 一个负责把事做完，一个负责把事打开 |',
      '| 情感模式 | 需要确定感，习惯忍 | 需要新鲜感，习惯说 | 甲方教乙方兑现，乙方教甲方表达 |',
      '| 价值观 | 先安全后发展 | 先意义后收益 | 冲突多在花钱与换赛道，需事先约定预算线 |',
      '| 沟通风格 | 沉默累积型 | 爆发清算型 | 甲方要提前说，乙方要降音量说 |',
      '',
      '## 沟通之道',
      '这对组合不缺感情，缺的是同步节奏。甲方习惯想清楚再讲，乙方习惯边讲边想，于是甲方觉得被催，乙方觉得被冷落。可行的做法是约定"两小时规则"：乙方抛出话题，甲方在两小时内必须给一个是否需要认真谈的答复，既不逼当场回答，也不允许无限期沉默。真正重要的议题放在散步或开车时说，眼神不对视，甲方反而讲得更多。',
      '',
      '## 冲突化解',
      '火土燥的一方冷战，水木动的一方翻旧账，这是你们最坏的固定剧本。破解点在前三十分钟：任何一方说出"我现在是在生气还是在解决问题"，另一方必须回答。乙方吵完就忘，甲方记很久，所以和好之后要留一句话做结——不是道歉，是"这件事我需要什么"。没有这一句，同一条裂缝会重复出现。',
      '',
      '## 共同成长',
      '你们的共同收益是抗风险能力：甲方让家庭有结构，乙方让家庭有出口。适合一起做需要长周期又带创造性的事，比如装修、开店、写点东西、备一笔共同基金。分工上让甲方管流程与钱，乙方管对外与审美，别互相接管对方的强项，否则会变成两边都别扭。',
      '',
      '## 未来八天',
      '| 日期 | 评分 | 简评 |',
      '| --- | --- | --- |',
      ...dates.map((d, i) => `| ${d} | ${60 + (i % 4) * 5} | ${['适合谈钱', '别在夜里做决定', '一起出门最好', '先各忙各的', '有小事要兑现承诺', '适合见家长', '少说多听', '一起定计划'][i % 8]} |`),
      '',
      '## 综合建议',
      '- 把"两小时规则"当成约定写下来，别靠默契。',
      '- 每季度做一次共同预算复盘，甲方报数、乙方提想做的事。',
      '- 吵架后必须留一句"我需要什么"作为收尾。',
      '- 一起推进一件长周期项目，比一起旅行更能加深关系。'
    ].join('\n')
  }

  if (system.includes('小团子') || user.includes('命理') || messages.length > 2) {
    return '从你的盘看，日主偏旺而喜用在泄，缺的不只是五行里那一项，而是把能量用出去的通道。你说的"缺什么"，落到日常就是两件事：一是输出（写作、表达、交付作品），二是流动（换环境、见生人、走陌生的路）。这两样补上了，所谓缺神也就不成立了。'
  }
  return '我在。把出生信息补齐，我就能帮你把盘排出来再看。'
}

const server = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (c) => (raw += c))
  req.on('end', () => {
    if (!req.url.endsWith('/chat/completions')) {
      res.writeHead(404, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ error: 'mock: unknown path ' + req.url }))
    }
    let body = {}
    try {
      body = JSON.parse(raw || '{}')
    } catch {
      /* 忽略 */
    }
    const text = reply(body.model, body.messages || [])
    if (body.stream) {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' })
      const pieces = text.match(/[\s\S]{1,24}/g) || []
      pieces.forEach((p, i) => {
        res.write('data: ' + JSON.stringify({ choices: [{ index: 0, delta: i === 0 ? { role: 'assistant', content: p } : { content: p }, finish_reason: null }] }) + '\n\n')
      })
      res.write('data: ' + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + '\n\n')
      res.write('data: [DONE]\n\n')
      return res.end()
    }
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 200, total_tokens: 300 } }))
  })
})

server.listen(PORT, '127.0.0.1', () => console.log('mock ai on http://127.0.0.1:' + PORT + '/v1'))
