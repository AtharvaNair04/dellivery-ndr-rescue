import {AsyncLocalStorage} from 'node:async_hooks'
const schema = 'CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, shipment TEXT UNIQUE, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS operations (token TEXT PRIMARY KEY, done INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS maintenance (name TEXT PRIMARY KEY, cursor INTEGER NOT NULL)'
const queries = {
  byId: 'SELECT data FROM conversations WHERE id=?',
  byShipment: 'SELECT data FROM conversations WHERE shipment=?',
  list: 'SELECT data FROM conversations',
  insert: 'INSERT INTO conversations VALUES (?,?,?) ON CONFLICT(shipment) DO NOTHING',
  save: 'UPDATE conversations SET data=? WHERE id=?',
  operation: 'SELECT done FROM operations WHERE token=?',
  done: 'INSERT INTO operations VALUES (?,1) ON CONFLICT(token) DO UPDATE SET done=1',
  cursor: 'SELECT cursor FROM maintenance WHERE name=?',
  setCursor: 'INSERT INTO maintenance VALUES (?,?) ON CONFLICT(name) DO UPDATE SET cursor=excluded.cursor'
}
export function storage() {
  const context = new AsyncLocalStorage()
  let ready
  async function initialize() {
    if (process.env.DATABASE_URL) {
      const {Pool} = await import('pg')
      const pool = new Pool({connectionString: process.env.DATABASE_URL, max: 4, connectionTimeoutMillis: 7000, idleTimeoutMillis: 10000})
      pool.on('error', () => console.warn('Database connection interrupted'))
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query('SELECT pg_advisory_xact_lock(872461)')
        await client.query(schema)
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      } finally { client.release() }
      return {
        async query(sql, args) {
          let position = 0
          return (await (context.getStore() || pool).query(sql.replaceAll('?', () => '$' + ++position), args)).rows
        },
        async lock(id, work) {
          const client = await pool.connect()
          try {
            await client.query('BEGIN')
            await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [id])
            const result = await context.run(client, work)
            await client.query('COMMIT')
            return result
          } catch (error) {
            await client.query('ROLLBACK')
            throw error
          } finally { client.release() }
        }
      }
    }
    if (process.env.VERCEL) throw new Error('DATABASE_URL is required on Vercel')
    const [{DatabaseSync}, {mkdirSync}, {resolve}] = await Promise.all([import('node:sqlite'), import('node:fs'), import('node:path')])
    const directory = resolve(process.env.DATA_DIR || 'data')
    mkdirSync(directory, {recursive: true})
    const db = new DatabaseSync(resolve(directory, 'rescue.db'))
    db.exec('PRAGMA journal_mode=WAL; ' + schema)
    const statements = new Map()
    return {
      query(sql, args) {
        if (!statements.has(sql)) statements.set(sql, db.prepare(sql))
        return statements.get(sql).all(...args)
      },
      lock: (_, work) => work()
    }
  }
  function connect() {
    ready ??= initialize().catch(error => { ready = undefined; throw error })
    return ready
  }
  return {
    async query(name, ...args) { return (await connect()).query(queries[name], args) },
    async lock(id, work) { return (await connect()).lock(id, work) }
  }
}
