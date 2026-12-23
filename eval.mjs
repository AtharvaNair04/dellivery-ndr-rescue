import {readFileSync} from 'node:fs'
import {reply} from './agent.mjs'

if (!process.argv[2]) throw new Error('Usage: node eval.mjs sample_conversations.jsonl')
const rows = readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line))
const now = Date.parse('2026-12-14T09:00:00Z')
const stats = {}
const misses = []
let matched = 0
let exact = 0
for (const row of rows) {
  const c = {reason: row.reason_code, lang: row.language, status: 'open'}
  let outcome
  const rejected = []
  for (const text of row.customer_turns) {
    const messages = await reply(c, text, {
      now,
      serviceable: async pin => pin !== row.gold.must_reject_pincode,
      write: async value => { outcome = value }
    })
    if (messages.some(message => /pincode cannot|pincode par delivery|पिनकोड पर सेवा|அஞ்சல் குறியீட்டில் சேவை/.test(message))) {
      rejected.push(text.match(/\d{5,7}/)?.[0])
    }
  }
  const actual = !row.customer_turns.length ? 'no_reply' : outcome?.action || c.intent || c.status
  const expected = row.gold.action
  const correct = actual === expected
  let fields = correct
  if (correct && expected === 'reattempt') {
    const offset = (Date.parse(outcome.date) - Date.parse('2026-12-14')) / 86400000
    fields = offset === row.gold.day_offset && outcome.slot === row.gold.slot
  }
  if (correct && expected === 'address_update') {
    fields = ['line1','landmark','pincode'].every(key => outcome[key]?.toLowerCase() === row.gold[key]?.toLowerCase())
      && (!row.gold.must_reject_pincode || rejected.includes(row.gold.must_reject_pincode))
  }
  const count = stats[expected] ??= {cases: 0, actionMatch: 0, exactMatch: 0}
  count.cases++
  if (correct) { matched++; count.actionMatch++ }
  if (fields) { exact++; count.exactMatch++ }
  else misses.push({id: row.conversation_id, expected, actual})
}
console.table(stats)
console.log(JSON.stringify({cases: rows.length, actionMatch: matched, exactMatch: exact, misses}, null, 2))
