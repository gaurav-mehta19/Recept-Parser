import { useState, useEffect } from 'react'
import UploadZone from './components/UploadZone'
import ReceiptEditor from './components/ReceiptEditor'
import SavedReceipts from './components/SavedReceipts'
import { ParsedReceipt, SavedReceipt } from './types'

export default function App() {
  const [parsed, setParsed] = useState<ParsedReceipt | null>(null)
  const [savedReceipts, setSavedReceipts] = useState<SavedReceipt[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/receipts')
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load')
        return r.json()
      })
      .then((data: SavedReceipt[]) => setSavedReceipts(data))
      .catch(() => setLoadError('Failed to load saved receipts'))
  }, [])

  const handleParsed = (receipt: ParsedReceipt) => {
    setParsed(receipt)
    setTimeout(() => {
      document.getElementById('receipt-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
  }

  const handleSaved = (receipt: SavedReceipt) => {
    setSavedReceipts((prev) => [receipt, ...prev])
    setParsed(null)
  }

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/receipts/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      setSavedReceipts((prev) => prev.filter((r) => r.id !== id))
    } catch {
      // silently ignore — a toast notification could go here
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Receipt Parser</h1>
        <p className="app-subtitle">Upload a receipt image and let AI extract the data</p>
      </header>
      <main>
        {loadError && <div className="error-msg" style={{ marginBottom: 16 }}>{loadError}</div>}
        <UploadZone onParsed={handleParsed} />
        {parsed && (
          <div id="receipt-editor">
            <ReceiptEditor receipt={parsed} onSaved={handleSaved} />
          </div>
        )}
        <SavedReceipts receipts={savedReceipts} onDelete={handleDelete} />
      </main>
    </div>
  )
}
