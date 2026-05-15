import db from '../db'

interface DbRow {
  id: number
  raw_json: string
  corrected_json: string
  created_at: string
}

export function save(rawJson: string, correctedJson: string): DbRow {
  const stmt = db.prepare('INSERT INTO receipts (raw_json, corrected_json) VALUES (?, ?)')
  const result = stmt.run([rawJson, correctedJson])
  const id = Number(result.lastInsertRowid)
  return db.prepare('SELECT * FROM receipts WHERE id = ?').get([id]) as unknown as DbRow
}

export function findAll(): DbRow[] {
  return db
    .prepare('SELECT * FROM receipts ORDER BY created_at DESC, id DESC')
    .all([]) as unknown as DbRow[]
}

export function deleteById(id: string): void {
  db.prepare('DELETE FROM receipts WHERE id = ?').run([id])
}
