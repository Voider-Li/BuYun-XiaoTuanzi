import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { router } from './routes.js'
import { ensureDirs, DATA_DIR } from './lib/store.js'
import { ensureSeedDocs } from './lib/rag.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.BUYUN_PORT || 5178)
const HOST = process.env.BUYUN_HOST || '127.0.0.1'
const app = express()

app.disable('x-powered-by')
app.use(express.json({ limit: '12mb' }))

app.use('/api', router)
app.use('/api', (req, res) => res.status(404).json({ error: '接口不存在：' + req.originalUrl }))

const dist = path.join(__dirname, '..', 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist))
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')))
}

ensureDirs()
const seeded = ensureSeedDocs()

app.listen(PORT, HOST, () => {
  console.log(`卜云服务已启动  http://${HOST}:${PORT}`)
  console.log(`数据目录  ${DATA_DIR}${seeded ? `（首次写入 ${seeded} 篇内置典籍）` : ''}`)
  if (!fs.existsSync(dist)) console.log('前端未构建：开发模式请用 npm run dev 打开 http://127.0.0.1:5173')
})
