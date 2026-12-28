import { useCallback, useEffect, useMemo, useState } from 'react'
import { PiggyBank, TrendingUp } from 'lucide-react'
import { closeFixedDeposit, createFixedDeposit, getFixedDeposits, getMyAccounts } from '../api'
import { calculateFdMaturity, formatCurrency, formatDateTime } from '../utils/format'
import { EmptyState, StatusBadge } from '../components/ui'

const FD_TENURES = [
  { months: 6, label: '6 Months' },
  { months: 12, label: '1 Year (12 Months)' },
  { months: 24, label: '2 Years (24 Months)' },
  { months: 36, label: '3 Years (36 Months)' },
  { months: 60, label: '5 Years (60 Months)' }
]

export default function FixedDepositsPage({ notify }) {
  const [tab, setTab] = useState('create')
  const [accounts, setAccounts] = useState([])
  const [deposits, setDeposits] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const [sourceAccountId, setSourceAccountId] = useState('')
  const [principalAmount, setPrincipalAmount] = useState('')
  const [tenureMonths, setTenureMonths] = useState('12')

  const loadDeposits = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getFixedDeposits()
      setDeposits(res.fixedDeposits || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load fixed deposits.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    loadDeposits()
    getMyAccounts({ status: 'active' })
      .then((res) => {
        const list = res.accounts || []
        setAccounts(list)
        if (list[0]) setSourceAccountId(list[0]._id)
      })
      .catch(() => {})
  }, [loadDeposits])

  const selectedAccount = accounts.find((a) => a._id === sourceAccountId)
  const currency = selectedAccount?.currency || 'INR'
  const fdCalc = useMemo(
    () => calculateFdMaturity(principalAmount || 0, tenureMonths),
    [principalAmount, tenureMonths]
  )

  async function handleCreate(e) {
    e.preventDefault()
    if (!sourceAccountId) return notify?.('Select a source account.', 'error')
    if ((Number(principalAmount) || 0) < 100) {
      return notify?.('Minimum FD amount is 100.', 'error')
    }
    setBusy(true)
    try {
      const res = await createFixedDeposit({
        sourceAccountId,
        principalAmount: Number(principalAmount),
        tenureMonths: Number(tenureMonths)
      })
      notify?.(res.message || 'Fixed deposit opened!', 'success')
      setPrincipalAmount('')
      setTab('list')
      loadDeposits()
      const refreshed = await getMyAccounts({ status: 'active' })
      setAccounts(refreshed.accounts || [])
    } catch (err) {
      notify?.(err.message || 'Failed to create fixed deposit.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleClose(fd) {
    const isMatured = new Date() >= new Date(fd.maturityDate)
    const msg = isMatured
      ? `Close matured FD ${fd.fdNumber} and credit ${formatCurrency(fd.maturityAmount, fd.currency)}?`
      : `Close FD ${fd.fdNumber} early? Early closure returns the principal (${formatCurrency(fd.principalAmount, fd.currency)}).`
    if (!window.confirm(msg)) return

    try {
      const res = await closeFixedDeposit(fd._id)
      notify?.(res.message || 'Fixed deposit closed.', 'success')
      loadDeposits()
    } catch (err) {
      notify?.(err.message || 'Failed to close FD.', 'error')
    }
  }

  return (
    <div className="sb-form-stack" style={{ gap: 20 }}>
      <div className="sb-tabs sb-tabs-auto">
        <button type="button" className={`sb-tab ${tab === 'create' ? 'active' : ''}`} onClick={() => setTab('create')}>
          Create FD
        </button>
        <button type="button" className={`sb-tab ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>
          My Deposits ({deposits.length})
        </button>
      </div>

      {tab === 'create' ? (
        <div className="sb-grid-asymmetric">
          <div className="sb-card">
            <div className="sb-card-header">
              <div className="sb-card-title"><PiggyBank size={19} /> Fixed Deposit</div>
            </div>

            <form className="sb-form-stack" onSubmit={handleCreate}>
              <div className="sb-field">
                <label className="sb-label">Source Account</label>
                <select
                  className="sb-select"
                  value={sourceAccountId}
                  onChange={(e) => setSourceAccountId(e.target.value)}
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

              <div className="sb-field">
                <label className="sb-label">Deposit Amount ({currency})</label>
                <input
                  type="number"
                  min="100"
                  step="1"
                  className="sb-input"
                  placeholder="Enter amount (min 100)"
                  value={principalAmount}
                  onChange={(e) => setPrincipalAmount(e.target.value)}
                  required
                />
              </div>

              <div className="sb-form-grid">
                <div className="sb-field">
                  <label className="sb-label">Tenure</label>
                  <select
                    className="sb-select"
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(e.target.value)}
                  >
                    {FD_TENURES.map((t) => (
                      <option key={t.months} value={t.months}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div className="sb-field">
                  <label className="sb-label">Interest Rate</label>
                  <div className="sb-rate-pill tabular">{fdCalc.rate.toFixed(2)}% p.a.</div>
                </div>
              </div>

              <div className="sb-mint-panel">
                <div className="sb-mint-icon"><TrendingUp size={22} /></div>
                <div>
                  <small>Maturity Amount</small>
                  <strong className="tabular">{formatCurrency(fdCalc.maturityAmount, currency)}</strong>
                  <span>
                    (for {formatCurrency(Number(principalAmount) || 0, currency)} at {fdCalc.rate.toFixed(2)}% for {tenureMonths} months)
                  </span>
                </div>
              </div>

              <button type="submit" className="sb-btn sb-btn-navy sb-btn-full sb-btn-lg" disabled={busy || accounts.length === 0}>
                {busy ? 'Opening FD...' : 'Create FD'}
              </button>
            </form>
          </div>

          <div className="sb-card">
            <div className="sb-card-header">
              <div className="sb-card-title">FD Interest Rate Tiers</div>
            </div>
            <div className="sb-receipt-box">
              <div className="sb-receipt-row">
                <span>1 – 11 Months</span>
                <strong className="tabular" style={{ color: 'var(--teal-600)' }}>5.50% p.a.</strong>
              </div>
              <div className="sb-receipt-row">
                <span>12 – 35 Months</span>
                <strong className="tabular" style={{ color: 'var(--teal-600)' }}>6.75% p.a.</strong>
              </div>
              <div className="sb-receipt-row">
                <span>36 – 120 Months</span>
                <strong className="tabular" style={{ color: 'var(--green-600)' }}>7.50% p.a.</strong>
              </div>
            </div>
            <p className="sb-form-hint" style={{ marginTop: 12, lineHeight: 1.55 }}>
              Rates are applied automatically by the backend when creating a fixed deposit.
              Estimated interest earned on current input:{' '}
              <strong style={{ color: 'var(--green-600)' }}>{formatCurrency(fdCalc.interestEarned, currency)}</strong>.
            </p>
          </div>
        </div>
      ) : (
        <div className="sb-card">
          <div className="sb-card-header">
            <div className="sb-card-title"><PiggyBank size={19} /> Fixed Deposits</div>
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
          ) : deposits.length === 0 ? (
            <EmptyState icon={PiggyBank} title="No fixed deposits yet" description="Create a fixed deposit to earn guaranteed returns." />
          ) : (
            <div className="sb-grid-accounts">
              {deposits.map((fd) => (
                <div className="sb-account-card" key={fd._id}>
                  <div className="sb-account-card-top">
                    <div>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--teal-600)' }}>
                        {fd.interestRate.toFixed(2)}% p.a. · {fd.tenureMonths} mo
                      </span>
                      <h3 style={{ fontSize: 16 }}>{fd.fdNumber}</h3>
                    </div>
                    <StatusBadge status={fd.status} />
                  </div>
                  <div className="sb-account-balance tabular">
                    {formatCurrency(fd.maturityAmount, fd.currency)}
                  </div>
                  <div className="sb-account-meta-grid">
                    <div>Principal: <strong className="tabular">{formatCurrency(fd.principalAmount, fd.currency)}</strong></div>
                    <div>Account: <strong>{fd.sourceAccount?.accountNumber}</strong></div>
                    <div style={{ gridColumn: '1 / -1' }}>Maturity Date: <strong>{formatDateTime(fd.maturityDate)}</strong></div>
                  </div>
                  {fd.status === 'active' && (
                    <button type="button" className="sb-btn sb-btn-outline sb-btn-sm sb-btn-full" onClick={() => handleClose(fd)}>
                      {new Date() >= new Date(fd.maturityDate) ? 'Claim Maturity Payout' : 'Close FD Early'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
