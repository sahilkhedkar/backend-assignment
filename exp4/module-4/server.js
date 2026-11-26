import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.dirname(fileURLToPath(import.meta.url))
const masterFile = path.join(dir, '../../exp2/customers.json')
const alteredFile = path.join(dir, '../../exp3/customers_altered.json')
const countFile = path.join(dir, 'count.json')
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2))
const send = (res, code, data) => { res.statusCode = code; res.end(JSON.stringify(data)) }
const findCount = (counts, id) => counts.find(x => x.id === id)
const countParts = (counts, id) => {
  const item = findCount(counts, id) || {}
  return {
    updateCount: item.updateCount ?? item.count ?? 0,
    alterCount: item.alterCount ?? 0,
  }
}
const records = () => {
  const counts = read(countFile)
  const master = read(masterFile)
  const altered = read(alteredFile)
  const alteredById = new Map(altered.map(row => [row.customerId, row]))
  const merged = master.map(row => {
    const changed = alteredById.get(row.customerId) || {}
    return { ...row, userName: changed.userName || row.userName, phoneNumber: changed.phoneNumber || row.phoneNumber, alteredAt: changed.alteredAt }
  })
  const masterIds = new Set(master.map(row => row.customerId))
  altered.filter(row => !masterIds.has(row.customerId)).forEach(row => merged.push(row))
  return merged.map(row => {
    const parts = countParts(counts, row.customerId)
    return { ...row, ...parts, count: parts.updateCount + parts.alterCount }
  })
}
const body = req => new Promise(resolve => {
  let text = ''
  req.on('data', part => text += part)
  req.on('end', () => resolve(JSON.parse(text || '{}')))
})
const valid = data => data.userName && data.phoneNumber && data.cupboardPreference

const httpServer = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json')
  if (req.url === '/api/change-counts') return res.end(JSON.stringify(records()))
  if (req.method === 'PUT' && req.url.startsWith('/api/customers/') && !req.url.endsWith('/alter')) {
    const id = req.url.split('/').pop(), data = await body(req)
    if (!valid(data)) return send(res, 400, { message: 'Name, phone and preferences are required' })
    const rows = read(masterFile), row = rows.find(x => x.customerId === id)
    if (!row) return send(res, 404, { message: 'Customer not found' })
    delete data.count
    delete data.customerId
    delete data.storedAt
    delete data.updatedAt
    Object.assign(row, data, { updatedAt: new Date().toISOString() })
    write(masterFile, rows)
    const counts = read(countFile), old = findCount(counts, id)
    if (old) {
      old.updateCount = (old.updateCount ?? old.count ?? 0) + 1
      old.alterCount = old.alterCount ?? 0
      old.count = old.updateCount + old.alterCount
    } else counts.push({ id, count: 1, updateCount: 1, alterCount: 0 })
    write(countFile, counts)
    const total = countParts(counts, id).updateCount + countParts(counts, id).alterCount
    return res.end(JSON.stringify({ message: `Thank you, ${row.userName}! Record updated ${total} time(s).` }))
  }
  if (req.method === 'PUT' && req.url.startsWith('/api/customers/') && req.url.endsWith('/alter')) {
    const id = req.url.split('/').slice(-2, -1)[0], data = await body(req)
    if (!data.userName || !data.phoneNumber) return send(res, 400, { message: 'Name and phone are required' })
    const altered = read(alteredFile)
    const master = read(masterFile)
    const source = altered.find(row => row.customerId === id) || master.find(row => row.customerId === id)
    if (!source) return send(res, 404, { message: 'Customer not found' })
    const index = altered.findIndex(row => row.customerId === id)
    const next = { ...source, userName: String(data.userName).trim(), phoneNumber: String(data.phoneNumber).trim(), alteredAt: new Date().toISOString() }
    if (index >= 0) altered[index] = { ...altered[index], ...next }
    else altered.push(next)
    write(alteredFile, altered)
    const counts = read(countFile), old = findCount(counts, id)
    if (old) {
      old.updateCount = old.updateCount ?? old.count ?? 0
      old.alterCount = (old.alterCount ?? 0) + 1
      old.count = old.updateCount + old.alterCount
    } else counts.push({ id, count: 1, updateCount: 0, alterCount: 1 })
    write(countFile, counts)
    return res.end(JSON.stringify({ message: `Thank you, ${next.userName}! ${id} was altered and saved to Experiment 3.` }))
  }
  const file = path.join(dir, req.url === '/' ? 'dist/index.html' : `dist${req.url}`)
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }
  if (fs.existsSync(file)) {
    res.setHeader('Content-Type', type[path.extname(file)] || 'application/octet-stream')
    return fs.createReadStream(file).pipe(res)
  }
  send(res, 404, { message: 'Page not found' })
})

const port = Number(globalThis.process?.env?.PORT || 3001)
httpServer.listen(port, '127.0.0.1', () => console.log(`Experiment 4: http://localhost:${port}`))
