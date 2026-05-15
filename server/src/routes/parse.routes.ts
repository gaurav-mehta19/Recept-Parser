import { Router } from 'express'
import multer from 'multer'
import { parse } from '../controllers/parse.controller'

const router = Router()
const upload = multer({ storage: multer.memoryStorage() })

router.post('/', upload.single('receipt'), parse)

export default router
