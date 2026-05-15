import * as repo from '../repositories/receipts.repository'
import { SavedReceipt } from '../types'

function deserialize(row: {
  id: number
  raw_json: string
  corrected_json: string
  created_at: string
}): SavedReceipt {
  return {
    ...row,
    raw_json: JSON.parse(row.raw_json),
    corrected_json: JSON.parse(row.corrected_json),
  }
}

export function save(rawJson: any, correctedJson: any): SavedReceipt {
  const row = repo.save(JSON.stringify(rawJson || correctedJson), JSON.stringify(correctedJson))
  return deserialize(row)
}

export function getAll(): SavedReceipt[] {
  return repo.findAll().map(deserialize)
}

export function remove(id: string): void {
  repo.deleteById(id)
}
