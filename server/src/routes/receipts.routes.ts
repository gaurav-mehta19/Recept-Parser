import { Router } from 'express'
import { save, getAll, remove } from '../controllers/receipts.controller'

const router = Router()

router.post('/', save)
router.get('/', getAll)
router.delete('/:id', remove)

export default router
