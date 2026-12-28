import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Search, ShieldCheck, Wallet } from 'lucide-react'
import { getBeneficiaries, getMyAccounts, lookupAccountNumber, transferFunds } from '../api'
import { formatCurrency } from '../utils/format'
import ReceiptModal from '../components/ReceiptModal'

export default function TransferPage({ notify }) {
  const [searchParams] = useSearchParams()
  const preBenId = searchParams.get('beneficiaryId') || ''

  const [mode, setMode] = useState(preBenId ? 'beneficiary' : 'account')
  const [accounts, setAccounts] = useState([])
  const [beneficiaries, setBeneficiaries] = useState([])
  const [fromAccountId, setFromAccountId] = useState('')
  const [toAccountNumber, setToAccountNumber] = useState('')
  const [lookupResult, setLookupResult] = useState(null)
  const [lookupError, setLookupError] = useState('')
  const [lookupBusy, setLookupBusy] = useState(false)
  const [beneficiaryId, setBeneficiaryId] = useState(preBenId)
  const [toAccountId, setToAccountId] = useState('')
  const [amount, setAmount] = useState('')
  const [remarks, setRemarks] = useState('')
  const [busy, setBusy] = useState(false)
  const [receiptId, setReceiptId] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([getMyAccounts({ status: 'active' }), getBeneficiaries()])
      .then(([accRes, benRes]) => {
        const activeList = accRes.accounts || []
        setAccounts(activeList)
        setBeneficiaries(benRes.beneficiaries || [])
        if (activeList.length > 0) setFromAccountId(activeList[0]._id)
        if (activeList.length > 1) setToAccountId(activeList[1]._id)
        if (!preBenId && benRes.beneficiaries?.length) {
          setBeneficiaryId(benRes.beneficiaries[0]._id)
        }
      })
      .catch((err) => notify?.(err.message || 'Failed to load transfer options.', 'error'))
  }, [notify, preBenId])

  const selectedFrom = useMemo(
    () => accounts.find((a) => a._id === fromAccountId),
    [accounts, fromAccountId]
  )

  const otherOwnAccounts = useMemo(
    () => accounts.filter((a) => a._id !== fromAccountId),
    [accounts, fromAccountId]
  )

  async function handleLookup() {
    if (!toAccountNumber.trim()) return
    setLookupBusy(true)
    setLookupError('')
    setLookupResult(null)
    try {
      const res = await lookupAccountNumber(toAccountNumber.trim())
      setLookupResult(res.account)
    } catch (err) {
      setLookupError(err.message || 'Account not found.')
    } finally {
      setLookupBusy(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!fromAccountId) return notify?.('Please select a source account.', 'error')
    const numericAmount = Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount < 0.01) {
      return notify?.('Enter a valid amount (minimum 0.01).', 'error')
    }

    const payload = {
      fromAccountId,
      amount: numericAmount,
      description: remarks.trim() || undefined
    }

    if (mode === 'account') {
      if (!toAccountNumber.trim()) return notify?.('Enter destination account number.', 'error')
      payload.toAccountNumber = toAccountNumber.trim().toUpperCase()
    } else if (mode === 'beneficiary') {
      if (!beneficiaryId) return notify?.('Select a saved beneficiary.', 'error')
      payload.beneficiaryId = beneficiaryId
    } else {
      if (!toAccountId) return notify?.('Select another account you own.', 'error')
      payload.toAccountId = toAccountId
    }

    setBusy(true)
    try {
      const res = await transferFunds(payload)
      notify?.(res.message || 'Transfer successful!', 'success')
      setAmount('')
      setRemarks('')
      setLookupResult(null)
      if (res.transaction?._id) setReceiptId(res.transaction._id)
      const refreshed = await getMyAccounts({ status: 'active' })
      setAccounts(refreshed.accounts || [])
    } catch (err) {
      notify?.(err.message || 'Transfer failed.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sb-grid-asymmetric">
      <div className="sb-card">
        <div className="sb-card-header" style={{ justifyContent: 'flex-start', gap: 12 }}>
          <button
            type="button"
            className="sb-icon-btn"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            <ArrowLeft size={17} />
          </button>
          <div className="sb-card-title">Fund Transfer</div>
        </div>

        <div className="sb-tabs" style={{ marginBottom: 20 }}>
          <button type="button" className={`sb-tab ${mode === 'account' ? 'active' : ''}`} onClick={() => setMode('account')}>
            To Account
          </button>
          <button type="button" className={`sb-tab ${mode === 'beneficiary' ? 'active' : ''}`} onClick={() => setMode('beneficiary')}>
            To Beneficiary
          </button>
          <button type="button" className={`sb-tab ${mode === 'own' ? 'active' : ''}`} onClick={() => setMode('own')}>
            Within My Accounts
          </button>
        </div>

        <form className="sb-form-stack" onSubmit={handleSubmit}>
          <div className="sb-field">
            <label className="sb-label">From Account</label>
            <select
              className="sb-select"
              value={fromAccountId}
              onChange={(e) => setFromAccountId(e.target.value)}
              required
            >
              {accounts.length === 0 && <option value="">No active accounts available</option>}
              {accounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.accountNumber} (Balance: {formatCurrency(acc.balance, acc.currency)})
                </option>
              ))}
            </select>
          </div>

          {mode === 'account' && (
            <div className="sb-field">
              <label className="sb-label">To Account Number</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="sb-input"
                  placeholder="Enter account number (e.g. NS1234567890)"
                  value={toAccountNumber}
                  onChange={(e) => {
                    setToAccountNumber(e.target.value.toUpperCase())
                    setLookupResult(null)
                    setLookupError('')
                  }}
                  required
                />
                <button
                  type="button"
                  className="sb-btn sb-btn-outline"
                  onClick={handleLookup}
                  disabled={lookupBusy || !toAccountNumber.trim()}
                >
                  <Search size={15} /> {lookupBusy ? '...' : 'Verify'}
                </button>
              </div>
              {lookupResult && (
                <div className="sb-alert sb-alert-success" style={{ marginTop: 4 }}>
                  <CheckCircle2 size={16} />
                  <span>
                    Verified: <strong>{lookupResult.holderName}</strong> · {lookupResult.accountType} ({lookupResult.currency})
                  </span>
                </div>
              )}
              {lookupError && <div className="sb-alert sb-alert-error" style={{ marginTop: 4 }}>{lookupError}</div>}
            </div>
          )}

          {mode === 'beneficiary' && (
            <div className="sb-field">
              <label className="sb-label">Select Beneficiary</label>
              {beneficiaries.length === 0 ? (
                <div className="sb-alert sb-alert-info">
                  No saved beneficiaries yet.{' '}
                  <button
                    type="button"
                    className="sb-link"
                    style={{ textDecoration: 'underline', marginLeft: 4 }}
                    onClick={() => navigate('/beneficiaries')}
                  >
                    Add one
                  </button>
                </div>
              ) : (
                <select
                  className="sb-select"
                  value={beneficiaryId}
                  onChange={(e) => setBeneficiaryId(e.target.value)}
                  required
                >
                  {beneficiaries.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.nickname} — {b.recipientName} ({b.accountNumber})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {mode === 'own' && (
            <div className="sb-field">
              <label className="sb-label">Destination Account</label>
              {otherOwnAccounts.length === 0 ? (
                <div className="sb-alert sb-alert-info">
                  You need at least two active accounts for self-transfers.
                </div>
              ) : (
                <select
                  className="sb-select"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  required
                >
                  {otherOwnAccounts.map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.accountNumber} ({acc.accountType} · {formatCurrency(acc.balance, acc.currency)})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="sb-field">
            <label className="sb-label">Amount {selectedFrom ? `(${selectedFrom.currency})` : ''}</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="sb-input"
              placeholder="Enter amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="sb-field">
            <label className="sb-label">Remarks (Optional)</label>
            <input
              type="text"
              className="sb-input"
              placeholder="Enter remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <button type="submit" className="sb-btn sb-btn-teal sb-btn-full sb-btn-lg" disabled={busy || accounts.length === 0}>
            {busy ? 'Transferring...' : 'Transfer Now'}
          </button>
        </form>
      </div>

      <div className="sb-form-stack">
        <div className="sb-card">
          <div className="sb-card-header">
            <div className="sb-card-title"><Wallet size={18} /> Source Account Summary</div>
          </div>
          {selectedFrom ? (
            <div className="sb-form-stack" style={{ gap: 12 }}>
              <div className="sb-mint-panel">
                <div>
                  <small>{selectedFrom.accountNumber}</small>
                  <strong className="tabular">{formatCurrency(selectedFrom.balance, selectedFrom.currency)}</strong>
                  <span style={{ textTransform: 'capitalize' }}>
                    {selectedFrom.accountType?.replace('_', ' ')} · {selectedFrom.branchName}
                  </span>
                </div>
              </div>
              <div className="sb-receipt-box">
                <div className="sb-receipt-row">
                  <span>Daily Transfer Limit</span>
                  <strong className="tabular">
                    {formatCurrency(selectedFrom.dailyTransferLimit ?? 5000, selectedFrom.currency)}
                  </strong>
                </div>
                <div className="sb-receipt-row">
                  <span>Daily Tx Limit</span>
                  <strong className="tabular">
                    {formatCurrency(selectedFrom.dailyTransactionLimit ?? 10000, selectedFrom.currency)}
                  </strong>
                </div>
                <div className="sb-receipt-row">
                  <span>Currency</span>
                  <strong>{selectedFrom.currency}</strong>
                </div>
              </div>
            </div>
          ) : (
            <p className="sb-form-hint">Select an active account to view available balance and limits.</p>
          )}
        </div>

        <div className="sb-card">
          <div className="sb-card-title" style={{ marginBottom: 10 }}>
            <ShieldCheck size={18} style={{ color: 'var(--teal-500)' }} /> Transfer Protection
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Every transfer verifies account status, currency matching, sufficient balance, and daily limits atomically.
            Instant digital receipts and notifications are generated for both sender and recipient.
          </p>
        </div>
      </div>

      <ReceiptModal transactionId={receiptId} onClose={() => setReceiptId(null)} notify={notify} />
    </div>
  )
}
