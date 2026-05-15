import request from 'supertest'
import express from 'express'

// Use a real in-memory SQLite so CRUD behavior is tested without I/O
jest.mock('../db', () => {
  const { Database } = require('node-sqlite3-wasm')
  const testDb = new Database(':memory:')
  testDb.exec(`
    CREATE TABLE receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      raw_json TEXT NOT NULL,
      corrected_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)
  return { __esModule: true, default: testDb }
})

import db from '../db'
import receiptsRouter from '../routes/receipts.routes'

const app = express()
app.use(express.json())
app.use('/', receiptsRouter)

const sampleCorrected = {
  merchant: 'Test Store',
  date: '2024-01-10',
  lineItems: [{ name: 'Item A', amount: 9.99 }],
  total: 9.99,
  lowConfidence: false,
  notes: null,
}

beforeEach(() => {
  db.prepare('DELETE FROM receipts').run([])
})

afterAll(() => {
  try {
    // close the in-memory test DB to avoid leaked handles
    db.close()
  } catch (e) {
    // ignore if close not supported
  }
})

describe('POST /api/receipts', () => {
  it('saves a receipt and returns it with an id', async () => {
    const res = await request(app)
      .post('/')
      .send({ corrected_json: sampleCorrected, raw_json: sampleCorrected })

    expect(res.status).toBe(200)
    expect(res.body.id).toBeGreaterThan(0)
    expect(res.body.corrected_json.merchant).toBe('Test Store')
    expect(res.body.created_at).toBeDefined()
  })

  it('returns 400 when corrected_json is missing', async () => {
    const res = await request(app).post('/').send({})
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/corrected_json/i)
  })
})

describe('GET /api/receipts', () => {
  it('returns an empty array when no receipts are saved', async () => {
    const res = await request(app).get('/')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns saved receipts in reverse chronological order', async () => {
    await request(app).post('/').send({ corrected_json: { ...sampleCorrected, merchant: 'First' } })
    await request(app).post('/').send({ corrected_json: { ...sampleCorrected, merchant: 'Second' } })

    const res = await request(app).get('/')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)
    expect(res.body[0].corrected_json.merchant).toBe('Second')
    expect(res.body[1].corrected_json.merchant).toBe('First')
  })
})

describe('DELETE /api/receipts/:id', () => {
  it('removes the receipt so it no longer appears in GET', async () => {
    const post = await request(app)
      .post('/')
      .send({ corrected_json: sampleCorrected })
    const { id } = post.body

    const del = await request(app).delete(`/${id}`)
    expect(del.status).toBe(200)
    expect(del.body.success).toBe(true)

    const list = await request(app).get('/')
    expect(list.body).toHaveLength(0)
  })
})
