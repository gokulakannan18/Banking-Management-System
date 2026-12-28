import { useEffect, useState } from 'react'
import { Download, Printer, ReceiptText } from 'lucide-react'
import { downloadTransactionReceiptTxt, getTransactionReceipt, saveBlob } from '../api'
import { formatCurrency, formatDateTime } from '../utils/format'
import { Modal, StatusBadge } from './ui'

export default function ReceiptModal({ transactionId, onClose, notify }) {
  const [receipt, setReceipt] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!transactionId) return
    let active = true
    setLoading(true)
    setError('')
    setReceipt(null)
    getTransactionReceipt(transactionId)
      .then((res) => {
        if (active) setReceipt(res.receipt)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load transaction receipt.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [transactionId])

  async function handleDownloadTxt() {
    if (!receipt) return
    try {
      const { blob, filename } = await downloadTransactionReceiptTxt(receipt.transactionId, receipt.referenceId)
      saveBlob(blob, filename)
      notify?.('Receipt downloaded.', 'success')
    } catch (err) {
      notify?.(err.message || 'Failed to download receipt.', 'error')
    }
  }

  return (
    <Modal
      open={Boolean(transactionId)}
      title="Transaction Receipt"
      subtitle={receipt ? receipt.referenceId : 'Verified banking record'}
      onClose={onClose}
    >
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 28 }}>
          <div className="sb-spinner" />
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Loading receipt...</span>
        </div>
      )}

      {error && <div className="sb-alert sb-alert-error">{error}</div>}

      {receipt && !loading && (
        <div className="sb-form-stack">
          <div className="sb-mint-panel" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="sb-mint-icon"><ReceiptText size={20} /></div>
              <div>
                <small>{receipt.receiptNumber}</small>
                <strong className="tabular">
                  {receipt.direction === 'credit' ? '+' : '-'}
                  {formatCurrency(receipt.amount, receipt.currency)}
                </strong>
                <span>{receipt.description}</span>
              </div>
            </div>
            <StatusBadge status={receipt.status} />
          </div>

          <div className="sb-receipt-box">
            <div className="sb-receipt-row">
              <span>Date &amp; Time</span>
              <strong>{formatDateTime(receipt.timestamp)}</strong>
            </div>
            <div className="sb-receipt-row">
              <span>Type</span>
              <strong style={{ textTransform: 'capitalize' }}>{receipt.type} ({receipt.direction})</strong>
            </div>
            <div className="sb-receipt-row">
              <span>Account</span>
              <strong>{receipt.account?.accountNumber} ({receipt.account?.accountType})</strong>
            </div>
            <div className="sb-receipt-row">
              <span>Holder</span>
              <strong>{receipt.account?.holderName}</strong>
            </div>
            {receipt.counterparty && (
              <div className="sb-receipt-row">
                <span>Counterparty</span>
                <strong>{receipt.counterparty.holderName} · {receipt.counterparty.accountNumber}</strong>
              </div>
            )}
            <div className="sb-receipt-row">
              <span>Balance After</span>
              <strong className="tabular">{formatCurrency(receipt.balanceAfter, receipt.currency)}</strong>
            </div>
            <div className="sb-receipt-row">
              <span>Performed By</span>
              <strong>{receipt.performedBy?.name || 'System'}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="sb-btn sb-btn-navy" style={{ flex: 1 }} onClick={handleDownloadTxt}>
              <Download size={16} /> Download TXT
            </button>
            <button type="button" className="sb-btn sb-btn-outline" style={{ flex: 1 }} onClick={() => window.print()}>
              <Printer size={16} /> Print
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
