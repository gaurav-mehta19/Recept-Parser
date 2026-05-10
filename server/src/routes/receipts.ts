import { Router, Request, Response } from 'express'
import db from '../db'

interface DbRow {
  id: number
  raw_json: string
  corrected_json: string
  created_at: string
}

const router = Router()

router.post('/', (req: Request, res: Response) => {
  const { raw_json, corrected_json } = req.body

  if (!corrected_json) {
    return res.status(400).json({ error: 'corrected_json is required' })
  }

  const rawStr = JSON.stringify(raw_json || corrected_json)
  const correctedStr = JSON.stringify(corrected_json)

  const stmt = db.prepare('INSERT INTO receipts (raw_json, corrected_json) VALUES (?, ?)')
  const result = stmt.run([rawStr, correctedStr])

  const id = Number(result.lastInsertRowid)
  const saved = db.prepare('SELECT * FROM receipts WHERE id = ?').get([id]) as unknown as DbRow

  return res.json({
    ...saved,
    raw_json: JSON.parse(saved.raw_json),
    corrected_json: JSON.parse(saved.corrected_json),
  })
})

router.get('/', (_req: Request, res: Response) => {
  const rows = db
    .prepare('SELECT * FROM receipts ORDER BY created_at DESC, id DESC')
    .all([]) as unknown as DbRow[]

  const receipts = rows.map((row) => ({
    ...row,
    raw_json: JSON.parse(row.raw_json),
    corrected_json: JSON.parse(row.corrected_json),
  }))

  return res.json(receipts)
})

router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params
  db.prepare('DELETE FROM receipts WHERE id = ?').run([id])
  return res.json({ success: true })
})

export default router
