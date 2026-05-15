import { Request, Response } from 'express'
import * as parseService from '../services/parse.service'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX = 10

type RateRecord = { count: number; resetAt: number }
const rateMap = new Map<string, RateRecord>()

function getClientIp(req: Request): string {
  return (req.headers['x-forwarded-for'] as string) || req.ip || req.socket.remoteAddress || 'unknown'
}

export async function parse(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' })
    return
  }

  const ip = getClientIp(req)
  const now = Date.now()
  const rec = rateMap.get(ip)
  if (!rec || rec.resetAt <= now) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
  } else {
    rec.count += 1
    if (rec.count > RATE_LIMIT_MAX) {
      res.status(429).json({ error: 'Rate limit exceeded' })
      return
    }
  }

  const { mimetype, buffer, size } = req.file as Express.Multer.File & { size: number }

  if (size > MAX_FILE_SIZE) {
    res.status(413).json({ error: 'File too large' })
    return
  }

  if (mimetype !== 'image/jpeg' && mimetype !== 'image/png') {
    res.status(400).json({ error: 'Only JPG and PNG files are accepted' })
    return
  }

  try {
    const result = await parseService.parseImage(buffer, mimetype)
    res.json(result)
  } catch (err: any) {
    console.error('Gemini API error:', err)
    const msg = String(err?.message)
    if (msg.includes('timeout') || msg.includes('LLM timeout')) {
      res.status(502).json({ error: 'LLM timeout' })
      return
    }
    if (msg.includes('429') || msg.toLowerCase().includes('rate limit')) {
      res.status(429).json({ error: 'LLM rate limited' })
      return
    }
    res.status(500).json({ error: 'Failed to process image with AI. Please try again.' })
  }
}
