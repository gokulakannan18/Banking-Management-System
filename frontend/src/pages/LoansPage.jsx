import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Briefcase,
  Calculator,
  Car,
  Check,
  GraduationCap,
  Home,
  Landmark,
  User,
  X
} from 'lucide-react'
import { applyForLoan, getLoans, getMyAccounts, repayLoan, reviewLoan } from '../api'
import { calculateEmi, formatCurrency, LOAN_RATE_MAP } from '../utils/format'
import { EmptyState, Modal, StatusBadge } from '../components/ui'

const LOAN_TYPES = [
  { id: 'personal', label: 'Personal Loan', icon: User, color: '#2563EB', bg: '#EBF3FF' },
  { id: 'home', label: 'Home Loan', icon: Home, color: '#059669', bg: '#E5F7F0' },
  { id: 'education', label: 'Education Loan', icon: GraduationCap, color: '#7C3AED', bg: '#F2ECFF' },
  { id: 'auto', label: 'Vehicle Loan', icon: Car, color: '#D97706', bg: '#FEF4E2' },
  { id: 'business', label: 'Business Loan', icon: Briefcase, color: '#0D9488', bg: '#DFF5F2' }
]

const TENURES = [6, 12, 24, 36, 48, 60, 120, 240, 360]

export default function LoansPage({ user, notify }) {
  const isStaff = user?.role === 'bank_staff' || user?.role === 'admin'
  const [tab, setTab] = useState(isStaff ? 'list' : 'apply')
  const [accounts, setAccounts] = useState([])
  const [loans, setLoans] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [busy, setBusy] = useState(false)

  const [form, setForm] = useState({
    loanType: 'personal',
    linkedAccountId: '',
    principalAmount: '',
    tenureMonths: '24',
    purpose: ''
  })

  const [repayTarget, setRepayTarget] = useState(null)
  const [repayAmount, setRepayAmount] = useState('')
  const [reviewTarget, setReviewTarget] = useState(null)
  const [reviewNotes, setReviewNotes] = useState('')

  const loadLoans = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getLoans({ status: statusFilter })
      setLoans(res.loans || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load loans.', 'error')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, notify])

  useEffect(() => {
    loadLoans()
    if (!isStaff) {
      getMyAccounts({ status: 'active' })
        .then((res) => {
          const list = res.accounts || []
          setAccounts(list)
          if (list[0]) setForm((prev) => ({ ...prev, linkedAccountId: prev.linkedAccountId || list[0]._id }))
        })
        .catch(() => {})
    }
  }, [loadLoans, isStaff])

  const selectedAccount = accounts.find((a) => a._id === form.linkedAccountId)
  const currency = selectedAccount?.currency || 'INR'
  const rate = LOAN_RATE_MAP[form.loanType]
  const emiPreview = useMemo(
    () => calculateEmi(form.principalAmount, rate, form.tenureMonths),
    [form.principalAmount, rate, form.tenureMonths]
  )

  async function handleApply(e) {
    e.preventDefault()
    if (!form.linkedAccountId) return notify?.('Select an active linked bank account.', 'error')
    if ((Number(form.principalAmount) || 0) < 100) {
      return notify?.('Loan amount must be at least 100.', 'error')
    }
    setBusy(true)
    try {
      const res = await applyForLoan({
        linkedAccountId: form.linkedAccountId,
        loanType: form.loanType,
        principalAmount: Number(form.principalAmount),
        tenureMonths: Number(form.tenureMonths),
        purpose: form.purpose
      })
      notify?.(res.message || 'Loan application submitted!', 'success')
      setForm((prev) => ({ ...prev, principalAmount: '', purpose: '' }))
      setTab('list')
      loadLoans()
    } catch (err) {
      notify?.(err.message || 'Loan application failed.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleRepay(e) {
    e.preventDefault()
    if (!repayTarget) return
    setBusy(true)
    try {
      const res = await repayLoan(repayTarget._id, repayAmount)
      notify?.(res.message || 'Repayment processed!', 'success')
      setRepayTarget(null)
      setRepayAmount('')
      loadLoans()
    } catch (err) {
      notify?.(err.message || 'Repayment failed.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleReview(decision) {
    if (!reviewTarget) return
    setBusy(true)
    try {
      const res = await reviewLoan(reviewTarget._id, decision, reviewNotes)
      notify?.(res.message || `Loan ${decision}.`, 'success')
      setReviewTarget(null)
      setReviewNotes('')
      loadLoans()
    } catch (err) {
      notify?.(err.message || 'Failed to review loan.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sb-form-stack" style={{ gap: 20 }}>
      {!isStaff && (
        <div className="sb-tabs sb-tabs-auto">
          <button type="button" className={`sb-tab ${tab === 'apply' ? 'active' : ''}`} onClick={() => setTab('apply')}>
            Apply Loan
          </button>
          <button type="button" className={`sb-tab ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>
            My Loans ({loans.length})
          </button>
        </div>
      )}

      {tab === 'apply' && !isStaff ? (
        <div className="sb-grid-asymmetric">
          <div className="sb-card">
            <div className="sb-card-header">
              <div className="sb-card-title"><Landmark size={19} /> Loan Services</div>
              <span className="sb-badge sb-badge-transfer">{rate}% p.a.</span>
            </div>

            <form className="sb-form-stack" onSubmit={handleApply}>
              <div className="sb-field">
                <label className="sb-label">Select Loan Type</label>
                <div className="sb-loan-types">
                  {LOAN_TYPES.map((lt) => {
                    const Icon = lt.icon
                    const isSelected = form.loanType === lt.id
                    return (
                      <button
                        key={lt.id}
                        type="button"
                        className={`sb-loan-type-card ${isSelected ? 'active' : ''}`}
                        onClick={() => setForm({ ...form, loanType: lt.id })}
                      >
                        <span className="sb-report-row-icon" style={{ background: lt.bg, color: lt.color }}>
                          <Icon size={18} />
                        </span>
                        <strong>{lt.label}</strong>
                        <small>{LOAN_RATE_MAP[lt.id]}%</small>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="sb-field">
                <label className="sb-label">Linked Active Account (for disbursement &amp; EMI)</label>
                <select
                  className="sb-select"
                  value={form.linkedAccountId}
                  onChange={(e) => setForm({ ...form, linkedAccountId: e.target.value })}
                  required
                >
                  {accounts.length === 0 && <option value="">No active accounts available</option>}
                  {accounts.map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.accountNumber} ({formatCurrency(acc.balance, acc.currency)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sb-form-grid">
                <div className="sb-field">
                  <label className="sb-label">Loan Amount ({currency})</label>
                  <input
                    type="number"
                    min="100"
                    step="1"
                    className="sb-input"
                    placeholder="Enter amount (min 100)"
                    value={form.principalAmount}
                    onChange={(e) => setForm({ ...form, principalAmount: e.target.value })}
                    required
                  />
                </div>
                <div className="sb-field">
                  <label className="sb-label">Tenure</label>
                  <select
                    className="sb-select"
                    value={form.tenureMonths}
                    onChange={(e) => setForm({ ...form, tenureMonths: e.target.value })}
                  >
                    {TENURES.map((m) => (
                      <option key={m} value={m}>
                        {m} months {m >= 12 && m % 12 === 0 ? `(${m / 12} yr${m === 12 ? '' : 's'})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sb-field">
                <label className="sb-label">Purpose (Optional)</label>
                <input
                  type="text"
                  className="sb-input"
                  placeholder="Briefly describe loan purpose"
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                />
              </div>

              <button type="submit" className="sb-btn sb-btn-navy sb-btn-full sb-btn-lg" disabled={busy || accounts.length === 0}>
                {busy ? 'Submitting...' : 'Apply Now'}
              </button>
            </form>
          </div>

          <div className="sb-card">
            <div className="sb-card-header">
              <div className="sb-card-title"><Calculator size={18} /> Estimated EMI</div>
            </div>
            <div className="sb-form-stack">
              <div className="sb-mint-panel">
                <div>
                  <small>Monthly Installment (EMI)</small>
                  <strong className="tabular">{formatCurrency(emiPreview.monthlyEmi, currency)}</strong>
                  <span>at {rate}% p.a. for {form.tenureMonths} months</span>
                </div>
              </div>
              <div className="sb-receipt-box">
                <div className="sb-receipt-row">
                  <span>Principal Amount</span>
                  <strong className="tabular">{formatCurrency(Number(form.principalAmount) || 0, currency)}</strong>
                </div>
                <div className="sb-receipt-row">
                  <span>Total Interest</span>
                  <strong className="tabular">{formatCurrency(emiPreview.totalInterest, currency)}</strong>
                </div>
                <div className="sb-receipt-row">
                  <span>Total Payable</span>
                  <strong className="tabular">{formatCurrency(emiPreview.totalPayable, currency)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="sb-card">
          <div className="sb-card-header">
            <div className="sb-card-title">
              <Landmark size={19} /> {isStaff ? 'Loan Applications & Portfolio' : 'My Loans'}
            </div>
            <select
              className="sb-select"
              style={{ width: 160, height: 38 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="closed">Closed</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
          ) : loans.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title="No loans found"
              description={isStaff ? 'Customer loan applications will appear here for review.' : 'Apply for a personal, home, education, vehicle, or business loan.'}
            />
          ) : (
            <div className="sb-grid-accounts">
              {loans.map((loan) => {
                const cur = loan.linkedAccount?.currency || 'USD'
                const progress = loan.totalPayable > 0
                  ? Math.min(100, Math.round((loan.amountPaid / loan.totalPayable) * 100))
                  : 0
                return (
                  <div className="sb-account-card" key={loan._id}>
                    <div className="sb-account-card-top">
                      <div>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--teal-600)', textTransform: 'uppercase' }}>
                          {loan.loanType} loan · {loan.interestRate}% p.a.
                        </span>
                        <h3 style={{ fontSize: 16 }}>{loan.loanNumber}</h3>
                        {isStaff && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {loan.customer?.name} ({loan.customer?.email})
                          </div>
                        )}
                      </div>
                      <StatusBadge status={loan.status} />
                    </div>

                    <div className="sb-account-balance tabular">
                      {formatCurrency(loan.principalAmount, cur)}
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Paid: {formatCurrency(loan.amountPaid, cur)}</span>
                        <strong>{progress}%</strong>
                      </div>
                      <div className="sb-progress-track">
                        <div className="sb-progress-fill" style={{ width: `${progress}%` }} />
                      </div>
                    </div>

                    <div className="sb-account-meta-grid">
                      <div>Monthly EMI: <strong className="tabular">{formatCurrency(loan.monthlyEmi, cur)}</strong></div>
                      <div>Remaining: <strong className="tabular">{formatCurrency(loan.remainingBalance, cur)}</strong></div>
                      <div>Tenure: <strong>{loan.tenureMonths} months</strong></div>
                      <div>Account: <strong>{loan.linkedAccount?.accountNumber}</strong></div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      {isStaff && loan.status === 'pending' && (
                        <button
                          type="button"
                          className="sb-btn sb-btn-teal sb-btn-sm sb-btn-full"
                          onClick={() => { setReviewTarget(loan); setReviewNotes('') }}
                        >
                          Review Application
                        </button>
                      )}
                      {loan.status === 'active' && (
                        <button
                          type="button"
                          className="sb-btn sb-btn-navy sb-btn-sm sb-btn-full"
                          onClick={() => {
                            setRepayTarget(loan)
                            setRepayAmount(String(Math.min(loan.monthlyEmi, loan.remainingBalance)))
                          }}
                        >
                          Repay EMI
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(repayTarget)}
        title="Loan Repayment"
        subtitle={repayTarget ? `${repayTarget.loanNumber} · Remaining: ${formatCurrency(repayTarget.remainingBalance, repayTarget.linkedAccount?.currency)}` : ''}
        onClose={() => setRepayTarget(null)}
      >
        <form className="sb-form-stack" onSubmit={handleRepay}>
          <div className="sb-field">
            <label className="sb-label">Payment Amount</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="sb-input"
              value={repayAmount}
              onChange={(e) => setRepayAmount(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="sb-btn sb-btn-teal sb-btn-full" disabled={busy}>
            {busy ? 'Processing...' : 'Confirm Repayment'}
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(reviewTarget)}
        title="Review Loan Application"
        subtitle={reviewTarget ? `${reviewTarget.loanNumber} · ${reviewTarget.customer?.name}` : ''}
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget && (
          <div className="sb-form-stack">
            <div className="sb-receipt-box">
              <div className="sb-receipt-row">
                <span>Loan Type</span>
                <strong style={{ textTransform: 'capitalize' }}>{reviewTarget.loanType}</strong>
              </div>
              <div className="sb-receipt-row">
                <span>Principal</span>
                <strong className="tabular">{formatCurrency(reviewTarget.principalAmount, reviewTarget.linkedAccount?.currency)}</strong>
              </div>
              <div className="sb-receipt-row">
                <span>Tenure / Rate</span>
                <strong>{reviewTarget.tenureMonths} mo @ {reviewTarget.interestRate}%</strong>
              </div>
              {reviewTarget.purpose && (
                <div className="sb-receipt-row">
                  <span>Purpose</span>
                  <strong>{reviewTarget.purpose}</strong>
                </div>
              )}
            </div>
            <div className="sb-field">
              <label className="sb-label">Review Notes</label>
              <textarea
                className="sb-textarea"
                placeholder="Add approval or rejection notes..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="sb-btn sb-btn-danger" style={{ flex: 1 }} disabled={busy} onClick={() => handleReview('rejected')}>
                <X size={16} /> Reject
              </button>
              <button type="button" className="sb-btn sb-btn-teal" style={{ flex: 1 }} disabled={busy} onClick={() => handleReview('approved')}>
                <Check size={16} /> Approve &amp; Disburse
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
