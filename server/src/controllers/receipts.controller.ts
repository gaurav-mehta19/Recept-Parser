import { Request, Response } from 'express'
import * as receiptsService from '../services/receipts.service'

export function save(req: Request, res: Response): void {
  const { raw_json, corrected_json } = req.body
  if (!corrected_json) {
    res.status(400).json({ error: 'corrected_json is required' })
    return
  }
  res.json(receiptsService.save(raw_json, corrected_json))
}

export function getAll(_req: Request, res: Response): void {
  res.json(receiptsService.getAll())
}

export function remove(req: Request, res: Response): void {
  receiptsService.remove(req.params.id)
  res.json({ success: true })
}
