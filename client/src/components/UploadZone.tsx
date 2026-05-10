import { useState, useRef, useEffect, DragEvent, ChangeEvent } from 'react'
import { ParsedReceipt } from '../types'

interface Props {
  onParsed: (receipt: ParsedReceipt) => void
}

export default function UploadZone({ onParsed }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const processFile = async (f: File) => {
    if (f.type !== 'image/jpeg' && f.type !== 'image/png') {
      setError('Please upload a JPG or PNG image.')
      return
    }

    setFile(f)
    setError(null)
    // revoke previous preview if present
    if (preview) {
      try {
        URL.revokeObjectURL(preview)
      } catch {}
    }
    setPreview(URL.createObjectURL(f))
    setLoading(true)

    try {
      const formData = new FormData()
      formData.append('receipt', f)

      const response = await fetch('/api/parse', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to parse receipt')
      }

      const parsed: ParsedReceipt = await response.json()
      onParsed(parsed)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) processFile(f)
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(true)
  }

  const handleDragLeave = () => setDragging(false)

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) processFile(f)
  }

  const handleReset = () => {
    setFile(null)
    if (preview) {
      try {
        URL.revokeObjectURL(preview)
      } catch {}
    }
    setPreview(null)
    setError(null)
    setLoading(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  // revoke previous preview when `preview` changes or on unmount
  useEffect(() => {
    const cur = preview
    return () => {
      if (cur) {
        try {
          URL.revokeObjectURL(cur)
        } catch {}
      }
    }
  }, [preview])

  const zoneClass = [
    'upload-zone',
    dragging ? 'dragging' : '',
    file ? 'has-file' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="card">
      <p className="section-title">Upload Receipt</p>
      <div
        className={zoneClass}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={!file && !loading ? () => inputRef.current?.click() : undefined}
        role={!file ? 'button' : undefined}
        tabIndex={!file ? 0 : undefined}
        onKeyDown={!file ? (e) => e.key === 'Enter' && inputRef.current?.click() : undefined}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png"
          style={{ display: 'none' }}
          onChange={handleChange}
        />

        {!file ? (
          <>
            <div className="upload-icon">🧾</div>
            <p className="upload-text">Drag & drop a receipt here, or click to browse</p>
            <p className="upload-hint">Supports JPG and PNG</p>
          </>
        ) : (
          <div className="preview-wrap">
            {preview && (
              <img src={preview} alt="Receipt preview" className="preview-image" />
            )}
            <p className="preview-filename">{file.name}</p>
            {loading ? (
              <div className="loading">
                <div className="spinner" />
                <span>Parsing receipt...</span>
              </div>
            ) : (
              <div className="upload-actions">
                <button className="btn btn-secondary btn-sm" onClick={handleReset}>
                  Upload a different image
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {error && <div className="error-msg">{error}</div>}
    </div>
  )
}
