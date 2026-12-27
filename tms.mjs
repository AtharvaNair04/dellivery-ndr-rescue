import {setTimeout as delay} from 'node:timers/promises'
const base = (process.env.TMS_URL || 'https://d2fx6o52qv8n2b.cloudfront.net').replace(/\/$/, '')
const queues = new Map()
const next = new Map()
export class TmsError extends Error {
  constructor(status) {
    super('TMS request failed')
    this.status = status
  }
}
async function pace(key) {
  const previous = queues.get(key) || Promise.resolve()
  const current = previous.then(async () => {
    await delay(Math.max(0, (next.get(key) || 0) - Date.now()))
    next.set(key, Date.now() + 2050)
  })
  queues.set(key, current)
  await current
}
export async function request(key, path, payload, idempotencyKey) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await pace(key)
    let wait = 300 * 2 ** attempt + Math.random() * 200
    try {
      const headers = {Authorization: 'Bearer ' + key}
      if (payload) headers['Content-Type'] = 'application/json'
      if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
      const response = await fetch(base + path, {
        method: payload ? 'POST' : 'GET', headers,
        body: payload ? JSON.stringify(payload) : undefined, signal: AbortSignal.timeout(9000)
      })
      if (response.ok) return response.status === 204 ? {} : await response.json()
      const retryAfter = response.headers.get('retry-after')
      if (retryAfter) {
        const ms = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now()
        if (Number.isFinite(ms)) wait = Math.max(wait, ms)
      }
      if (response.status !== 429 && response.status < 500) throw new TmsError(response.status)
    } catch (error) {
      if (error instanceof TmsError) throw error
    }
    if (attempt < 4) await delay(wait)
  }
  throw new TmsError(503)
}
function events(response) {
  const list = response.events ?? response.items ?? response.data ?? response.ndrs ?? response.results
  if (!Array.isArray(list)) throw new TmsError(502)
  return list
}
export async function lookup(key, awb) {
  const data = await request(key, '/v1/ndr?awb=' + encodeURIComponent(awb) + '&per_page=50')
  return events(data).find(item => item.awb === awb)
}
export async function* openEvents(key) {
  for (let page = 1; page;) {
    const data = await request(key, '/v1/ndr?status=open&per_page=50&page=' + page)
    yield* events(data)
    page = data.next_page
  }
}
export function write(key, c, outcome, token) {
  const {action, date, slot, line1, landmark, pincode} = outcome
  const [endpoint, body] = {
    reattempt: ['reattempt', {date, slot, note: 'Customer confirmed in delivery chat'}],
    address_update: ['address', {line1, landmark, pincode, city: c.city}],
    prepaid: ['payment-mode', {mode: 'prepaid'}],
    rto: ['rto', {reason: 'Customer declined delivery'}],
    opt_out: ['opt-out', {}]
  }[action]
  return request(key, '/v1/shipments/' + encodeURIComponent(c.awb) + '/' + endpoint, body, token)
}
export async function openPage(key, page) {
  const data = await request(key, '/v1/ndr?status=open&per_page=50&page=' + page)
  return {items: events(data), nextPage: data.next_page}
}
