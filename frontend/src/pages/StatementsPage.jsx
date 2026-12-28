import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Eye, FileText, Printer } from 'lucide-react'
import { downloadStatementFile, getMyAccounts, getStatementPreview, saveBlob } from '../api'
import { formatCurrency, formatDateTime } from '../utils/format'
import { EmptyState, StatusBadge } from '../components/ui'

export default function StatementsPage({ notify }) {
  const [searchParams] = useSearchParams()
  const [accounts, setAccounts] = useState([])
  const [accountId, setAccountId] = useState(searchParams.get('accountId') || '')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [format, setFormat] = useState('pdf') // 'pdf' | 'csv' | 'txt'
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getMyAccounts()
      .then((res) => {
        const list = res.accounts || []
        setAccounts(list)
        if (!accountId && list[0]) setAccountId(list[0]._id)
      })
      .catch((err) => notify?.(err.message || 'Failed to load accounts.', 'error'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadPreview() {
    setBusy(true)
    try {
      const res = await getStatementPreview({ accountId: accountId || undefined, startDate, endDate })
      setPreview(res.statement)
    } catch (err) {
      notify?.(err.message || 'Failed to generate preview.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDownload() {
    if (format === 'pdf') {
      if (!preview) {
        await loadPreview()
      }
      setTimeout(() => window.print(), 200)
      return
    }
    if (format === 'txt' && !accountId) {
      notify?.('Please select a specific account to download a TXT statement.', 'error')
      return
    }
    setBusy(true)
    try {
      const { blob, filename } = await downloadStatementFile(
        { accountId: accountId || undefined, startDate, endDate },
        format
      )
      saveBlob(blob, filename)
      notify?.(`Statement downloaded (${format.toUpperCase()}).`, 'success')
    } catch (err) {
      notify?.(err.message || 'Failed to download statement.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const displayCurrency = preview?.account?.currency || accounts.find((a) => a._id === accountId)?.currency || 'USD'

  return (
    <div className="sb-grid-asymmetric">
      <div className="sb-card sb-no-print">
        <div className="sb-card-header">
          <div className="sb-card-title">
            <FileText size={19} /> Account Statement
          </div>
        </div>

        <div className="sb-form-stack">
          <div className="sb-field">
            <label className="sb-label">Select Account</label>
            <select className="sb-select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">All Accounts</option>
              {accounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.accountNumber} ({acc.accountType}) — {formatCurrency(acc.balance, acc.currency)}
                </option>
              ))}
            </select>
          </div>

          <div className="sb-form-grid">
            <div className="sb-field">
              <label className="sb-label">Start Date</label>
              <input type="date" className="sb-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="sb-field">
              <label className="sb-label">End Date</label>
              <input type="date" className="sb-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          <div className="sb-field">
            <label className="sb-label">Download Format</label>
            <div className="sb-radio-row">
              {[
                { id: 'pdf', label: 'PDF (Print)' },
                { id: 'csv', label: 'Excel / CSV' },
                { id: 'txt', label: 'Text (.txt)' }
              ].map((opt) => (
                <label key={opt.id} className={`sb-radio-pill ${format === opt.id ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="statementFormat"
                    checked={format === opt.id}
                    onChange={() => setFormat(opt.id)}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="sb-btn sb-btn-outline" style={{ flex: 1 }} onClick={loadPreview} disabled={busy}>
              <Eye size={16} /> Preview
            </button>
            <button type="button" className="sb-btn sb-btn-navy" style={{ flex: 1.4 }} onClick={handleDownload} disabled={busy}>
              {format === 'pdf' ? <Printer size={16} /> : <Download size={16} />}
              {busy ? 'Preparing...' : 'Download Statement'}
            </button>
          </div>
        </div>
      </div>

      <div className="sb-card">
        <div className="sb-card-header">
          <div className="sb-card-title">Statement Preview</div>
          {preview?.account && (
            <span className="sb-badge sb-badge-active">{preview.account.accountNumber}</span>
          )}
        </div>

        {!preview ? (
          <EmptyState
            icon={FileText}
            title="No statement preview loaded"
            description="Choose your account and date range, then click Preview to inspect entries before exporting."
          />
        ) : (
          <div className="sb-form-stack">
            <div className="sb-summary-strip">
              <div className="sb-summary-tile">
                <small>Credits</small>
                <strong className="tabular sb-amount-credit">+{formatCurrency(preview.summary?.totalCredits, displayCurrency)}</strong>
              </div>
              <div className="sb-summary-tile">
                <small>Debits</small>
                <strong className="tabular sb-amount-debit">-{formatCurrency(preview.summary?.totalDebits, displayCurrency)}</strong>
              </div>
              <div className="sb-summary-tile">
                <small>Entries</small>
                <strong className="tabular">{preview.summary?.transactionCount || 0}</strong>
              </div>
            </div>

            {preview.transactions?.length ? (
              <div className="sb-table-wrap">
                <table className="sb-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th>Type</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.transactions.map((tx) => (
                      <tr key={tx._id}>
                        <td style={{ fontSize: 12 }}>{formatDateTime(tx.createdAt)}</td>
                        <td>
                          <strong>{tx.description}</strong>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{tx.referenceId}</div>
                        </td>
                        <td><StatusBadge status={tx.type} /></td>
                        <td style={{ textAlign: 'right' }} className={`tabular ${tx.direction === 'credit' ? 'sb-amount-credit' : 'sb-amount-debit'}`}>
                          <strong>{tx.direction === 'credit' ? '+' : '-'}{formatCurrency(tx.amount, tx.currency)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="sb-form-hint">No transactions matched this period.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
