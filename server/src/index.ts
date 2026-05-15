import './env' // must be first — loads .env before any route module runs
import express from 'express'
import cors from 'cors'
import parseRouter from './routes/parse.routes'
import receiptsRouter from './routes/receipts.routes'

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json())

app.use('/api/parse', parseRouter)
app.use('/api/receipts', receiptsRouter)

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
