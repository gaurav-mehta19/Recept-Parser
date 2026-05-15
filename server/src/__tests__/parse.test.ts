import request from 'supertest'
import express from 'express'
import { ParsedReceipt } from '../types'

// mockGenerateContent is referenced inside jest.mock factory — allowed because name starts with "mock"
const mockGenerateContent = jest.fn()

jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: jest.fn().mockReturnValue({
      generateContent: mockGenerateContent,
    }),
  })),
}))

import parseRouter from '../routes/parse.routes'

const app = express()
app.use(express.json())
app.use('/', parseRouter)

const validReceipt: ParsedReceipt = {
  merchant: 'Corner Cafe',
  date: '2024-03-15',
  lineItems: [
    { name: 'Coffee', amount: 4.5 },
    { name: 'Tax', amount: 0.36 },
  ],
  total: 4.86,
  lowConfidence: false,
  notes: null,
}

const pngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

describe('POST /api/parse', () => {
  beforeEach(() => mockGenerateContent.mockReset())

  it('returns 400 when no file is uploaded', async () => {
    const res = await request(app).post('/')
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/no file/i)
  })

  it('returns 400 for unsupported file types', async () => {
    const res = await request(app)
      .post('/')
      .attach('receipt', Buffer.from('fake gif'), { filename: 'r.gif', contentType: 'image/gif' })
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/jpg.*png|png.*jpg/i)
  })

  it('returns parsed receipt when LLM returns valid JSON', async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => JSON.stringify(validReceipt) },
    })

    const res = await request(app)
      .post('/')
      .attach('receipt', pngBuffer, { filename: 'receipt.png', contentType: 'image/png' })

    expect(res.status).toBe(200)
    expect(res.body.merchant).toBe('Corner Cafe')
    expect(res.body.total).toBe(4.86)
    expect(res.body.lineItems).toHaveLength(2)
    expect(res.body.parseError).toBeUndefined()
  })

  it('returns parseError receipt when LLM returns malformed JSON', async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => '```json\n{ broken json }' },
    })

    const res = await request(app)
      .post('/')
      .attach('receipt', pngBuffer, { filename: 'receipt.png', contentType: 'image/png' })

    expect(res.status).toBe(200)
    expect(res.body.parseError).toBe(true)
    expect(res.body.lowConfidence).toBe(true)
    expect(res.body.merchant).toBeNull()
    expect(res.body.lineItems).toEqual([])
  })

  it('returns 413 when uploaded file exceeds size limit', async () => {
    // create buffer slightly larger than 5MB
    const bigBuf = Buffer.alloc(5 * 1024 * 1024 + 1)

    const res = await request(app)
      .post('/')
      .attach('receipt', bigBuf, { filename: 'big.png', contentType: 'image/png' })

    expect(res.status).toBe(413)
    expect(res.body.error).toMatch(/file too large/i)
  })

  it('enforces IP-based rate limit after repeated requests', async () => {
    mockGenerateContent.mockResolvedValue({ response: { text: () => JSON.stringify(validReceipt) } })

    // send repeated requests until we hit 429 (robust if previous tests consumed quota)
    let got429 = false
    let successCount = 0
    let lastStatus = 0
    for (let i = 0; i < 20; i++) {
      const r = await request(app)
        .post('/')
        .attach('receipt', pngBuffer, { filename: `r${i}.png`, contentType: 'image/png' })
      lastStatus = r.status
      if (r.status === 429) {
        got429 = true
        break
      }
      if (r.status === 200) successCount++
    }

    expect(got429).toBe(true)
    expect(successCount).toBeGreaterThan(0)
    expect(lastStatus).toBe(429)
  })
})
