import http from 'node:http'
import {createHash, randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {storage} from './storage.mjs'
import {seal, unseal} from './eval-keys.mjs'
import {opening, reply, language, isStop} from './agent.mjs'
import * as tms from './tms.mjs'

const demo = process.env.DEMO_MODE !== 'false'
const tenant = process.env.TMS_API_KEY
const opsToken = process.env.OPS_TOKEN
if (!demo && !opsToken) throw new Error('OPS_TOKEN is required outside demo mode')
const db = storage()
const keys = new Map()
const queues = new Map()
const hash = value => createHash('sha256').update(value).digest('hex')
const load = row => row && JSON.parse(row.data)
const get = async id => load((await db.query('byId', id))[0])
const listAll = async () => (await db.query('list')).map(load)
const save = c => db.query('save', JSON.stringify(c), c.id)
const event = (c, type, details = {}) => c.timeline.push({type, at: Date.now(), ...details})
function messages(c, texts, role = 'agent') {
  for (const text of texts) event(c, 'message', {role, text})
  return texts.map(text => ({text}))
}
async function start(ndr, key, mode, demoScope = 'local') {
  const scope = hash(key || 'demo:' + demoScope)
  const shipment = hash([scope, ndr.awb, ndr.ndr_id].join('|'))
  const existing = load((await db.query('byShipment', shipment))[0])
  if (existing) {
    if (mode === 'eval' && !process.env.DATABASE_URL) keys.set(existing.id, key)
    return existing
  }
  const optedOut = (await listAll()).some(c => c.scope === scope && c.awb === ndr.awb && c.status === 'opt_out')
  const c = {
    id: randomUUID(), shipment, scope, mode, awb: ndr.awb, brand: ndr.brand,
    city: ndr.address?.city, reason: ndr.reason_code || 'CUSTOMER_NOT_REACHABLE',
    lang: language('', ndr.customer?.preferred_language), status: optedOut ? 'opt_out' : 'open',
    created: Date.now(), timeline: []
  }
  if (mode === 'eval') {
    if (process.env.DATABASE_URL) c.sealedKey = seal(key, shipment)
    else keys.set(c.id, key)
  }
  event(c, 'ndr_received', {attemptedAt: ndr.attempted_at})
  if (!optedOut) messages(c, [opening(c)])
  await db.query('insert', c.id, c.shipment, JSON.stringify(c))
  return load((await db.query('byShipment', shipment))[0])
}
function serial(id, work) {
  const running = (queues.get(id) || Promise.resolve()).then(async () => {
    const result = await db.lock(id, async () => {
      try { return {value: await work()} }
      catch (error) { return {error} }
    })
    if (result.error) throw result.error
    return result.value
  })
  const tail = running.catch(() => {})
  queues.set(id, tail)
  return running.finally(() => {
    if (queues.get(id) === tail) queues.delete(id)
  })
}
function activeKey(c) {
  const key = c.mode === 'tenant' ? tenant : c.sealedKey ? unseal(c.sealedKey, c.shipment) : keys.get(c.id)
  if (!key && c.mode !== 'demo') throw new HttpError(409)
  return key
}
async function write(c, outcome) {
  const token = hash(c.shipment + '|' + JSON.stringify(outcome))
  if ((await db.query('operation', token))[0]?.done) return
  const key = activeKey(c)
  event(c, 'write_started', {action: outcome.action})
  if (key) await tms.write(key, c, outcome, token)
  await db.query('done', token)
  event(c, 'write_committed', {action: outcome.action})
}
async function inbound(id, text) {
  return serial(id, async () => {
    const c = await get(id)
    if (!c) throw new HttpError(404)
    if (c.status === 'opt_out') {
      if (isStop(text)) await write(c, {action: 'opt_out'})
      return []
    }
    event(c, 'message', {role: 'customer', text})
    c.responded = true
    await save(c)
    try {
      const out = await reply(c, text, {
        now: Date.now(),
        serviceable: async pin => {
          const key = activeKey(c)
          if (!key) return /^[1-9]\d{5}$/.test(pin)
          try {
            const result = await tms.request(key, '/v1/pincodes/' + pin)
            return result.serviceable === true
          } catch (error) {
            if (error.status === 404) return false
            throw error
          }
        },
        write: outcome => write(c, outcome)
      })
      if (['reattempt', 'address_update', 'prepaid', 'rto', 'opt_out', 'close_politely'].includes(c.status)) c.resolved ??= Date.now()
      const result = messages(c, out)
      await save(c)
      return result
    } catch (error) {
      event(c, 'action_failed', {status: error.status || 500})
      await save(c)
      throw error
    }
  })
}

class HttpError extends Error {
  constructor(status) {
    super('Request failed')
    this.status = status
  }
}
async function body(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 16000) throw new HttpError(413)
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    throw new HttpError(400)
  }
}
function input(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw new HttpError(400)
  return value.trim()
}
function ops(req) {
  if (opsToken && req.headers.authorization !== 'Bearer ' + opsToken) throw new HttpError(401)
}
function publicChat(c) {
  return {id: c.id, status: c.status, timeline: c.timeline.filter(e => e.type === 'message')}
}
function metrics(list) {
  const contacted = list.filter(c => c.timeline.some(e => e.role === 'agent')).length
  const resolved = list.filter(c => c.resolved)
  const rescueActions = new Set(['reattempt', 'address_update', 'prepaid'])
  const rescued = resolved.filter(c => rescueActions.has(c.status)).length
  const times = resolved.map(c => c.resolved - c.created).sort((a, b) => a - b)
  const middle = Math.floor(times.length / 2)
  const median = times.length ? (times[middle] + times[Math.floor((times.length - 1) / 2)]) / 2 : null
  return {contacted, resolved: resolved.length, rescued, rescuePercent: contacted ? rescued / contacted * 100 : 0, medianMinutes: median === null ? null : median / 60000}
}
const frontend = readFileSync(new URL('./index.html', import.meta.url))
export async function handle(req, res) {
  const send = (data, status = 200) => {
    res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'})
    res.end(JSON.stringify(data))
  }
  try {
    const url = new URL(req.url, 'http://localhost')
    const path = url.pathname === '/api/rescue' ? url.searchParams.get('__route') || '/' : url.pathname
    let demoScope = 'local'
    if (process.env.VERCEL && demo && path.startsWith('/api/ops')) {
      const cookie = (req.headers.cookie || '').match(/(?:^|;\s*)rescue_demo=([a-f0-9-]{36})(?:;|$)/)
      demoScope = cookie?.[1] || randomUUID()
      if (!cookie) res.setHeader('Set-Cookie', 'rescue_demo=' + demoScope + '; Path=/; HttpOnly; Secure; SameSite=Lax')
    }
    const post = req.method === 'POST'
    if (!post && (path === '/' || /^\/chat\/[a-f0-9-]+$/.test(path))) {
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer'})
      return res.end(frontend)
    }
    if (path === '/health') return send({ok: true})
    if (path === '/api/maintenance') {
      if (!process.env.CRON_SECRET || req.headers.authorization !== 'Bearer ' + process.env.CRON_SECRET) throw new HttpError(401)
      await reminders()
      if (tenant) await syncPage()
      return send({ok: true})
    }
    if (path.startsWith('/api/eval/')) {
      if (process.env.ENABLE_EVAL !== 'true' || !post) throw new HttpError(404)
      if (path === '/api/eval/conversations') {
        const data = await body(req)
        const key = input(data?.tms_api_key, 512)
        const ndr = await tms.lookup(key, input(data?.awb, 100))
        if (!ndr) throw new HttpError(404)
        const c = await start(ndr, key, 'eval')
        const initial = c.timeline.find(item => item.role === 'agent')
        return send({conversation_id: c.id, messages: c.status !== 'opt_out' && initial ? [{text: initial.text}] : []})
      }
      const match = path.match(/^\/api\/eval\/conversations\/([a-f0-9-]+)\/messages$/)
      if (!match || (await get(match[1]))?.mode !== 'eval') throw new HttpError(404)
      return send({messages: await inbound(match[1], input((await body(req))?.text, 2000))})
    }
    if (path === '/api/ops') {
      ops(req)
      await reminders()
      const list = (await listAll()).filter(c => c.mode === 'tenant' || (c.mode === 'demo' && (!process.env.VERCEL || c.scope === hash('demo:' + demoScope)))).reverse()
      return send({demo, metrics: metrics(list), conversations: list})
    }
    if (post && path === '/api/ops/demo' && demo) {
      ops(req)
      const data = await body(req)
      const awb = 'DEMO-' + randomUUID().slice(0, 8).toUpperCase()
      const c = await start({awb, ndr_id: awb, brand: 'Demo brand', address: {city: 'Delhi'},
        reason_code: input(data?.reason, 80), customer: {preferred_language: data?.lang}}, null, 'demo', demoScope)
      return send({id: c.id})
    }
    const match = path.match(/^\/api\/(chat|ops)\/([a-f0-9-]+)(?:\/(messages|takeover))?$/)
    if (!match) throw new HttpError(404)
    const [, surface, id, action] = match
    const existing = await get(id)
    if (!existing || existing.mode === 'eval') throw new HttpError(404)
    if (surface === 'ops') {
      ops(req)
      if (process.env.VERCEL && existing.mode === 'demo' && existing.scope !== hash('demo:' + demoScope)) throw new HttpError(404)
      if (!post) return send(existing)
      const data = await body(req)
      return send(await serial(id, async () => {
        const c = await get(id)
        if (['opt_out', 'close_politely'].includes(c.status)) throw new HttpError(409)
        if (action === 'takeover') {
          if (data?.active) c.status = 'human'
          else if (c.status === 'human') c.status = 'open'
          event(c, data?.active ? 'takeover' : 'automation_resumed')
        } else if (action === 'messages' && c.status === 'human') {
          const text = input(data?.text, 2000)
          if (/refund|discount|cashback|free delivery|रिफंड|छूट|தள்ளுபடி/i.test(text)) throw new HttpError(422)
          messages(c, [text], 'operator')
        } else throw new HttpError(409)
        await save(c)
        return c
      }))
    }
    if (!post && !action) {
      await remind(existing)
      return send(publicChat(await get(id)))
    }
    if (post && action === 'messages') return send({messages: await inbound(id, input((await body(req))?.text, 2000))})
    throw new HttpError(404)
  } catch (error) {
    const status = error.status || 500
    send({error: status >= 500 ? 'Service temporarily unavailable. Please retry.' : 'Request could not be completed.'}, status)
  }
}

const reminderInterval = Number(process.env.REMINDER_MINUTES || 30) * 60000
async function remind(item) {
  if (item.status !== 'open' || item.responded || Date.now() - (item.reminded || item.created) < reminderInterval) return
  await serial(item.id, async () => {
    const c = await get(item.id)
    if (c.status !== 'open' || c.responded || Date.now() - (c.reminded || c.created) < reminderInterval) return
    if (!c.reminded) {
      c.reminded = Date.now()
      messages(c, [opening(c)])
      event(c, 'reminder')
    } else {
      c.status = 'human'
      event(c, 'no_reply_handoff')
    }
    await save(c)
  })
}
async function reminders() {
  for (const c of await listAll()) await remind(c)
}
async function syncPage() {
  await serial('tms-poll', async () => {
    const page = (await db.query('cursor', 'tms-poll'))[0]?.cursor || 1
    const {items, nextPage} = await tms.openPage(tenant, page)
    for (const item of items) await start(item, tenant, 'tenant')
    await db.query('setCursor', 'tms-poll', nextPage || 1)
  })
}
if (!process.env.VERCEL) {
  if (tenant) {
    let polling = false
    async function poll() {
      if (polling) return
      polling = true
      try {
        for await (const ndr of tms.openEvents(tenant)) await start(ndr, tenant, 'tenant')
      } catch { console.warn('TMS poll failed; will retry') }
      finally { polling = false }
    }
    void poll()
    setInterval(poll, Number(process.env.POLL_MINUTES || 5) * 60000)
  }
  setInterval(() => void reminders().catch(() => console.warn('Reminder processing failed')), 5000)
  http.createServer(handle).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Dellivery NDR Rescue is running'))
}
