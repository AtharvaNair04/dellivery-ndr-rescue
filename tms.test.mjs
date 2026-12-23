import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {test} from 'node:test'

test('replays a lost write response using the same idempotency key', async () => {
  const tokens = new Set()
  let attempts = 0
  let committed = 0
  const fake = createServer((req, res) => {
    attempts++
    const token = req.headers['idempotency-key']
    assert.equal(token, 'stable-operation')
    if (!tokens.has(token)) {
      tokens.add(token)
      committed++
      req.socket.destroy()
      return
    }
    res.setHeader('Content-Type', 'application/json')
    res.end('{"ok":true}')
  })
  await new Promise(resolve => fake.listen(0, '127.0.0.1', resolve))
  process.env.TMS_URL = 'http://127.0.0.1:' + fake.address().port
  try {
    const {write} = await import('./tms.mjs')
    const result = await write('test-key', {awb: 'TEST-123'}, {
      action: 'reattempt', date: '2026-12-24', slot: 'morning'
    }, 'stable-operation')
    assert.deepEqual(result, {ok: true})
    assert.equal(attempts, 2)
    assert.equal(committed, 1)
  } finally {
    await new Promise(resolve => fake.close(resolve))
    delete process.env.TMS_URL
  }
})
