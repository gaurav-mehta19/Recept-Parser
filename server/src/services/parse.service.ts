import { GoogleGenerativeAI } from '@google/generative-ai'
import { ParsedReceipt } from '../types'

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

async function callModelWithRetries(model: any, promptParts: any[], retries = 2, timeoutMs = 30000) {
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
      const msg = String(err?.message).toLowerCase()
      if (msg.includes('429') || msg.includes('rate limit')) throw err
      const backoff = 300 * Math.pow(3, attempt - 1)
      await new Promise((r) => setTimeout(r, backoff))
    }
  }
  throw lastErr
}

function errorReceipt(raw: string): ParsedReceipt {
  return {
    parseError: true,
    raw,
    merchant: null,
    date: null,
    lineItems: [],
    total: null,
    lowConfidence: true,
    notes: 'Could not parse receipt automatically. Please fill in the fields manually.',
  }
}

export async function parseImage(buffer: Buffer, mimetype: string): Promise<ParsedReceipt> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
  const imagePart = {
    inlineData: {
      data: buffer.toString('base64'),
      mimeType: mimetype,
    },
  }

  const result = await callModelWithRetries(model, [PROMPT, imagePart])
  let rawText = (result.response.text() || '').trim()

  if (rawText.startsWith('```')) {
    const idx = rawText.indexOf('\n')
    if (idx > -1) rawText = rawText.slice(idx + 1)
    if (rawText.endsWith('```')) rawText = rawText.slice(0, -3)
    rawText = rawText.trim()
  }

  try {
    const parsed = JSON.parse(rawText)
    if (!isValidParsedReceipt(parsed)) return errorReceipt(rawText)
    return parsed
  } catch {
    return errorReceipt(rawText)
  }
}
