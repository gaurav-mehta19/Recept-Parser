import { useState } from 'react'
import { SavedReceipt } from '../types'

interface Props {
  receipts: SavedReceipt[]
  onDelete: (id: number) => void
}

export default function SavedReceipts({ receipts, onDelete }: Props) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [deleting, setDeleting] = useState<Set<number>>(new Set())

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleDelete = async (id: number) => {
    setDeleting((prev) => new Set(prev).add(id))
    await onDelete(id)
    setDeleting((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  const formatTimestamp = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dateStr
    }
  }

  const formatAmount = (amount: number | null) => {
    if (amount == null) return '—'
    try {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount)
    } catch {
      return `₹${amount.toFixed(2)}`
    }
  }

  return (
    <div className="card">
      <p className="section-title">
        Saved Receipts{receipts.length > 0 ? ` (${receipts.length})` : ''}
      </p>

      {receipts.length === 0 ? (
        <p className="empty-state">No saved receipts yet</p>
      ) : (
        <ul className="receipt-list">
          {receipts.map((r) => {
            const data = r.corrected_json
            const isOpen = expanded.has(r.id)
            const isDeleting = deleting.has(r.id)

            return (
              <li key={r.id} className="receipt-item">
                <div
                  className="receipt-summary"
                  onClick={() => toggleExpand(r.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && toggleExpand(r.id)}
                >
                  <div className="receipt-info">
                    <div className="receipt-merchant">
                      {data.merchant || 'Unknown merchant'}
                    </div>
                    <div className="receipt-meta">
                      {data.date || 'No date'} &middot; Saved {formatTimestamp(r.created_at)}
                    </div>
                  </div>
                  <div className="receipt-total">{formatAmount(data.total)}</div>
                  <span className={`receipt-expand-icon${isOpen ? ' open' : ''}`}>▼</span>
                </div>

                {isOpen && (
                  <div className="receipt-details">
                    {data.lineItems.length > 0 ? (
                      <table className="receipt-details-table">
                        <tbody>
                          {data.lineItems.map((item, i) => (
                            <tr key={i}>
                              <td>{item.name}</td>
                              <td>{formatAmount(item.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="receipt-notes" style={{ marginBottom: 12 }}>
                        No line items recorded
                      </p>
                    )}

                    {data.notes && (
                      <p className="receipt-notes">{data.notes}</p>
                    )}

                    <div className="receipt-delete-wrap">
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(r.id)}
                        disabled={isDeleting}
                      >
                        {isDeleting ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
