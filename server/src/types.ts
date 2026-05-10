export interface LineItem {
  name: string
  amount: number
}

export interface ParsedReceipt {
  merchant: string | null
  date: string | null
  lineItems: LineItem[]
  total: number | null
  lowConfidence: boolean
  notes: string | null
  parseError?: boolean
  raw?: string
}

export interface SavedReceipt {
  id: number
  raw_json: ParsedReceipt
  corrected_json: ParsedReceipt
  created_at: string
}
