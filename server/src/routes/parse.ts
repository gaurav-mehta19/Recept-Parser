import { Router, Request, Response } from 'express'
import multer from 'multer'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { ParsedReceipt } from '../types'

const router = Router()
const upload = multer({ storage: multer.memoryStorage() })

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

const PROMPT = `You are a receipt parser. Extract data from this receipt image and return ONLY valid JSON with no markdown, no backticks, no explanation. Just raw JSON.

{
  "merchant": "string or null",
  "date": "YYYY-MM-DD or null",
  "lineItems": [
    { "name": "string", "amount": number }
  ],
  "total": number or null,
  "lowConfidence": boolean,
  "notes": "string or null"
}

Rules:
- Include taxes, tips, discounts as separate line items with clear labels e.g. "Tax", "Tip", "Discount"
- lowConfidence should be true if image is blurry, faded, rotated, or unusual format
- notes should explain any uncertainty e.g. "handwritten tip amount unclear"
- amount should always be a number, never a string
- If a field cannot be determined, use null
- Return ONLY the JSON object, nothing else`

// Limits
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX = 10

type RateRecord = { count: number; resetAt: number }
const rateMap = new Map<string, RateRecord>()

function getClientIp(req: Request) {
  return (req.headers['x-forwarded-for'] as string) || req.ip || req.socket.remoteAddress || 'unknown'
}

function isValidParsedReceipt(obj: any): boolean {
  if (obj == null || typeof obj !== 'object') return false
  const { merchant, date, lineItems, total, lowConfidence } = obj
  if (!(merchant === null || typeof merchant === 'string')) return false
  if (!(date === null || (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)))) return false
  if (!Array.isArray(lineItems)) return false
  for (const it of lineItems) {
    if (typeof it !== 'object' || typeof it.name !== 'string') return false
    if (typeof it.amount !== 'number' || !Number.isFinite(it.amount)) return false
  }
  if (!(total === null || typeof total === 'number' || Number.isFinite(total))) return false
  if (typeof lowConfidence !== 'boolean') return false
  return true
}

async function callModelWithRetries(model: any, promptParts: any[], retries = 2, timeoutMs = 10000) {
  let attempt = 0
  let lastErr: any
  while (attempt <= retries) {
    attempt += 1
    try {
      const p = model.generateContent(promptParts)
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('LLM timeout')), timeoutMs))
      const result = await Promise.race([p, timeout])
      return result
    } catch (err: any) {
      lastErr = err
      // If it's a 429-like error, bubble up immediately
      const msg = String(err && err.message).toLowerCase()
      if (msg.includes('429') || msg.includes('rate limit')) {
        throw err
      }
      // otherwise backoff and retry
      const backoff = 300 * Math.pow(3, attempt - 1)
      await new Promise((r) => setTimeout(r, backoff))
    }
  }
  throw lastErr
}

router.post('/', upload.single('receipt'), async (req: Request, res: Response) => {
  // basic presence
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' })
  }

  const ip = getClientIp(req)
  const now = Date.now()
  const rec = rateMap.get(ip)
  if (!rec || rec.resetAt <= now) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
  } else {
    rec.count += 1
    if (rec.count > RATE_LIMIT_MAX) {
      return res.status(429).json({ error: 'Rate limit exceeded' })
    }
  }

  const file = req.file
  const { mimetype, buffer, size } = file as Express.Multer.File & { size: number }

  if (size > MAX_FILE_SIZE) {
    return res.status(413).json({ error: 'File too large' })
  }

  if (mimetype !== 'image/jpeg' && mimetype !== 'image/png') {
    return res.status(400).json({ error: 'Only JPG and PNG files are accepted' })
  }

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

    const imagePart = {
      inlineData: {
        data: buffer.toString('base64'),
        mimeType: mimetype,
      },
    }

    const result = await callModelWithRetries(model, [PROMPT, imagePart])
    let rawText = result.response.text()
    rawText = (rawText || '').trim()

    // Strip common markdown/code fences
    if (rawText.startsWith('```')) {
      const idx = rawText.indexOf('\n')
      if (idx > -1) rawText = rawText.slice(idx + 1)
      if (rawText.endsWith('```')) rawText = rawText.slice(0, -3)
      rawText = rawText.trim()
    }

    try {
      const parsed = JSON.parse(rawText)
      if (!isValidParsedReceipt(parsed)) {
        const errorReceipt: ParsedReceipt = {
          parseError: true,
          raw: rawText,
          merchant: null,
          date: null,
          lineItems: [],
          total: null,
          lowConfidence: true,
          notes: 'Could not parse receipt automatically. Please fill in the fields manually.',
        }
        return res.json(errorReceipt)
      }
      return res.json(parsed)
    } catch {
      const errorReceipt: ParsedReceipt = {
        parseError: true,
        raw: rawText,
        merchant: null,
        date: null,
        lineItems: [],
        total: null,
        lowConfidence: true,
        notes: 'Could not parse receipt automatically. Please fill in the fields manually.',
      }
      return res.json(errorReceipt)
    }
  } catch (err: any) {
    console.error('Gemini API error:', err)
    const msg = String(err && err.message)
    if (msg.includes('timeout') || msg.includes('LLM timeout')) {
      return res.status(502).json({ error: 'LLM timeout' })
    }
    if (msg.includes('429') || msg.toLowerCase().includes('rate limit')) {
      return res.status(429).json({ error: 'LLM rate limited' })
    }
    return res.status(500).json({ error: 'Failed to process image with AI. Please try again.' })
  }
})

export default router
