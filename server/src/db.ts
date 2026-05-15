import { Database } from 'node-sqlite3-wasm'
import fs from 'fs'
import path from 'path'

const dbPath = path.join(__dirname, '../../receipts.db')

// Remove stale lock directory left by a previously crashed process
const lockPath = dbPath + '.lock'
if (fs.existsSync(lockPath)) {
  fs.rmSync(lockPath, { recursive: true, force: true })
}

const db = new Database(dbPath)

try {
  db.exec("PRAGMA busy_timeout = 5000")

  db.exec(`
    CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      raw_json TEXT NOT NULL,
      corrected_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)
} catch (err) {
  console.error('Failed to initialize receipts database at', dbPath)
  console.error(err)
  throw err
}

export default db

// Ensure DB is closed on process exit to avoid leaving file locks
function safeClose() {
  try {
    // some sqlite implementations expose close()
    if (db && typeof (db as any).close === 'function') (db as any).close()
  } catch (e) {
    // ignore
  }
}

process.on('exit', safeClose)
process.on('SIGINT', () => {
  safeClose()
  process.exit()
})
process.on('SIGTERM', () => {
  safeClose()
  process.exit()
})
