import { useState } from 'react'
import { ParsedReceipt, SavedReceipt } from '../types'

interface Props {
  receipt: ParsedReceipt
  onSaved: (saved: SavedReceipt) => void
}

interface FormState {
  merchant: string
  date: string
  lineItems: Array<{ name: string; amount: string }>
  total: string
}

function toFormState(r: ParsedReceipt): FormState {
  return {
    merchant: r.merchant ?? '',
    date: r.date ?? '',
    lineItems: r.lineItems.map((item) => ({
      name: item.name,
      amount: String(item.amount),
    })),
    total: r.total != null ? String(r.total) : '',
  }
}

export default function ReceiptEditor({ receipt, onSaved }: Props) {
  const [form, setForm] = useState<FormState>(() => toFormState(receipt))
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateLineItem = (index: number, field: 'name' | 'amount', value: string) => {
    setForm((prev) => {
      const items = [...prev.lineItems]
      items[index] = { ...items[index], [field]: value }
      return { ...prev, lineItems: items }
    })
  }

  const removeLineItem = (index: number) => {
    setForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, i) => i !== index),
    }))
  }

  const addLineItem = () => {
    setForm((prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, { name: '', amount: '' }],
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    setSaveSuccess(false)

    const correctedReceipt: ParsedReceipt = {
      merchant: form.merchant.trim() || null,
      date: form.date || null,
      lineItems: form.lineItems
        .filter((item) => item.name.trim())
        .map((item) => ({
          name: item.name.trim(),
          amount: Number(item.amount),
        })),
      total: form.total !== '' ? Number(form.total) : null,
      lowConfidence: receipt.lowConfidence,
      notes: receipt.notes,
    }

    try {
      const response = await fetch('/api/receipts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          raw_json: receipt,
          corrected_json: correctedReceipt,
        }),
      })

      if (!response.ok) throw new Error('Server error')

      const saved: SavedReceipt = await response.json()
      setSaveSuccess(true)
      setTimeout(() => onSaved(saved), 1200)
    } catch {
      setError('Failed to save receipt. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  // Track which fields were null in the original parse for null-field highlighting
  const origNullMerchant = receipt.merchant === null
  const origNullDate = receipt.date === null
  const origNullTotal = receipt.total === null
  const origEmptyItems = receipt.lineItems.length === 0

  // Validation: amounts must be numbers when a line item has a name; total if present must be numeric
  const amountsValid = form.lineItems.every((item) => {
    if (!item.name.trim()) return true
    const n = Number(item.amount)
    return Number.isFinite(n)
  })
  const totalValid = form.total === '' ? true : Number.isFinite(Number(form.total))
  const formValid = amountsValid && totalValid

  return (
    <div className="card">
      <p className="section-title">Review &amp; Edit Receipt</p>

      {receipt.parseError && (
        <div className="banner banner-orange">
          ⚠️ Could not parse receipt automatically — please fill in the fields manually
        </div>
      )}

      {!receipt.parseError && receipt.lowConfidence && (
        <div className="banner banner-yellow">
          ⚠️ Low confidence extraction — please review all fields carefully
        </div>
      )}

      {receipt.notes && <p className="notes-text">{receipt.notes}</p>}

      {/* Merchant */}
      <div className="form-group">
        <label className="form-label">Merchant Name</label>
        <input
          type="text"
          className={`form-input${origNullMerchant && !form.merchant ? ' null-field' : ''}`}
          placeholder="Enter merchant name"
          value={form.merchant}
          onChange={(e) => setForm((prev) => ({ ...prev, merchant: e.target.value }))}
        />
      </div>

      {/* Date */}
      <div className="form-group">
        <label className="form-label">Date</label>
        <input
          type="date"
          className={`form-input${origNullDate && !form.date ? ' null-field' : ''}`}
          value={form.date}
          onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
        />
      </div>

      {/* Line items */}
      <div className="line-items-section">
        <span className="line-items-label">Line Items</span>

        {form.lineItems.length === 0 && origEmptyItems && (
          <div className="line-items-empty">
            No line items found — add them manually below
          </div>
        )}

        {form.lineItems.length > 0 && (
          <table className="line-items-table">
            <thead>
              <tr>
                        <th>Name</th>
                        <th>Amount (₹)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {form.lineItems.map((item, i) => (
                <tr key={i}>
                  <td>
                    <input
                      type="text"
                      className="line-item-input"
                      placeholder="Item name"
                      value={item.name}
                      onChange={(e) => updateLineItem(i, 'name', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="line-item-input"
                      placeholder="0.00"
                      step="0.01"
                      min="0"
                      value={item.amount}
                      onChange={(e) => updateLineItem(i, 'amount', e.target.value)}
                    />
                    {item.name.trim() && !Number.isFinite(Number(item.amount)) && (
                      <div className="field-error" style={{ color: 'crimson', fontSize: 12 }}>
                        Invalid amount
                      </div>
                    )}
                  </td>
                  <td>
                    <button
                      className="delete-row-btn"
                      onClick={() => removeLineItem(i)}
                      title="Remove line item"
                      aria-label="Remove line item"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <button className="add-line-item-btn" onClick={addLineItem}>
          + Add line item
        </button>
      </div>

      {/* Total */}
      <div className="form-group">
        <label className="form-label">Total (₹)</label>
        <input
          type="number"
          step="0.01"
          min="0"
          className={`form-input${origNullTotal && form.total === '' ? ' null-field' : ''}`}
          placeholder="0.00"
          value={form.total}
          onChange={(e) => setForm((prev) => ({ ...prev, total: e.target.value }))}
        />
      </div>

      {error && <div className="error-msg">{error}</div>}

      <div className="save-actions">
        <button
          className="btn btn-primary"
          onClick={handleSave}
          disabled={saving || saveSuccess || !formValid}
        >
          {saving ? 'Saving…' : 'Save Receipt'}
        </button>
        {saveSuccess && <span className="success-msg">Receipt saved!</span>}
      </div>
    </div>
  )
}
