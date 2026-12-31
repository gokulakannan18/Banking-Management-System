import { useEffect, useState } from 'react'
import {
  Landmark, PiggyBank, ShieldAlert, BarChart3, CheckCircle2,
  XCircle, FileSpreadsheet, RefreshCw, Search
} from 'lucide-react'
import {
  applyForLoan,
  getLoans,
  reviewLoan,
  repayLoan,
  createFixedDeposit,
  getFixedDeposits,
  closeFixedDeposit,
  getMonitoredTransactions,
  getTransactionReport,
  getAccountActivityReport,
  getLoanReport,
  downloadReportCsv
} from './api'
import { triggerBlobDownload } from './TransactionTools'

const LOAN_RATES = {
  personal: 11.5,
  home: 8.2,
  auto: 9.5,
  education: 7.5,
  business: 12.0
}

function estimateMonthlyEmi(principal, annualRate, months) {
  const p = Number(principal)
  const m = Number(months)
  if (!Number.isFinite(p) || p < 100 || !Number.isFinite(m) || m < 1) return 0
  const r = annualRate / 12 / 100
  if (r === 0) return Math.round((p / m) * 100) / 100
  const factor = Math.pow(1 + r, m)
  return Math.round(((p * r * factor) / (factor - 1)) * 100) / 100
}

function getFdRate(months) {
  const m = Number(months)
  if (m >= 36) return 7.5
  if (m >= 12) return 6.75
  return 5.5
}

export function LoansPanel({ role, accounts = [], onDataChanged }) {
  const isStaffOrAdmin = role === 'bank_staff' || role === 'admin'
  const activeAccounts = accounts.filter(a => a.status === 'active')

  const [loans, setLoans] = useState([])
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [loanForm, setLoanForm] = useState({
    linkedAccountId: '',
    loanType: 'personal',
    principalAmount: '',
    tenureMonths: 12,
    purpose: ''
  })

  const [reviewNotesMap, setReviewNotesMap] = useState({})
  const [repayAmountMap, setRepayAmountMap] = useState({})

  async function loadLoans() {
    setLoading(true)
    setError('')
    try {
      const res = await getLoans({ status: statusFilter })
      setLoans(res.loans || [])
    } catch (err) {
      setError(err.message || 'Unable to load loans.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLoans()
  }, [statusFilter])

  useEffect(() => {
    if (activeAccounts.length === 0) {
      if (loanForm.linkedAccountId) {
        setLoanForm(prev => ({ ...prev, linkedAccountId: '' }))
      }
      return
    }
    if (!activeAccounts.some(a => a._id === loanForm.linkedAccountId)) {
      setLoanForm(prev => ({ ...prev, linkedAccountId: activeAccounts[0]._id }))
    }
  }, [accounts])

  async function handleApply(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await applyForLoan({
        ...loanForm,
        principalAmount: Number(loanForm.principalAmount),
        tenureMonths: Number(loanForm.tenureMonths)
      })
      setMessage(res.message || 'Loan application submitted.')
      setLoanForm(prev => ({ ...prev, principalAmount: '', purpose: '' }))
      await loadLoans()
      if (onDataChanged) await onDataChanged()
    } catch (err) {
      setError(err.message || 'Unable to submit loan application.')
    } finally {
      setBusy(false)
    }
  }

  async function handleReview(loanId, decision) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await reviewLoan(loanId, decision, reviewNotesMap[loanId] || '')
      setMessage(res.message || `Loan ${decision}.`)
      await loadLoans()
      if (onDataChanged) await onDataChanged()
    } catch (err) {
      setError(err.message || 'Unable to review loan.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRepay(loanId) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await repayLoan(loanId, repayAmountMap[loanId])
      setMessage(res.message || 'Loan repayment processed.')
      setRepayAmountMap(prev => ({ ...prev, [loanId]: '' }))
      await loadLoans()
      if (onDataChanged) await onDataChanged()
    } catch (err) {
      setError(err.message || 'Unable to process loan repayment.')
    } finally {
      setBusy(false)
    }
  }

  const rate = LOAN_RATES[loanForm.loanType] || 10
  const estimatedEmi = estimateMonthlyEmi(loanForm.principalAmount, rate, loanForm.tenureMonths)

  return (
    <div>
      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      {!isStaffOrAdmin && (
        activeAccounts.length === 0 ? (
          <div className="empty-accounts">
            <Landmark size={34} />
            <h3>Active bank account required</h3>
            <p>You need at least one active bank account before applying for a loan.</p>
          </div>
        ) : (
          <form className="management-panel account-form" onSubmit={handleApply}>
            <div className="management-panel-heading">
              <div>
                <h3>Apply for a Loan</h3>
                <p>Interest rate: {rate}% p.a.{estimatedEmi > 0 ? ` · Est. EMI: ${estimatedEmi.toFixed(2)}/mo` : ''}</p>
              </div>
            </div>

            <div className="management-grid">
              <label>
                Disbursement &amp; Repayment Account
                <select
                  value={loanForm.linkedAccountId}
                  onChange={e => setLoanForm({ ...loanForm, linkedAccountId: e.target.value })}
                  required
                >
                  <option value="">Select active account...</option>
                  {activeAccounts.map(acc => (
                    <option key={acc._id} value={acc._id}>
                      {acc.accountNumber} ({acc.accountType}) — {acc.currency} {Number(acc.balance).toFixed(2)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Loan Type
                <select
                  value={loanForm.loanType}
                  onChange={e => setLoanForm({ ...loanForm, loanType: e.target.value })}
                >
                  <option value="personal">Personal (11.5%)</option>
                  <option value="home">Home (8.2%)</option>
                  <option value="auto">Auto (9.5%)</option>
                  <option value="education">Education (7.5%)</option>
                  <option value="business">Business (12.0%)</option>
                </select>
              </label>

              <label>
                Principal Amount (Min 100)
                <input
                  type="number"
                  min="100"
                  step="0.01"
                  value={loanForm.principalAmount}
                  onChange={e => setLoanForm({ ...loanForm, principalAmount: e.target.value })}
                  placeholder="1000.00"
                  required
                />
              </label>

              <label>
                Tenure (Months)
                <input
                  type="number"
                  min="1"
                  max="360"
                  value={loanForm.tenureMonths}
                  onChange={e => setLoanForm({ ...loanForm, tenureMonths: e.target.value })}
                  required
                />
              </label>

              <label>
                Purpose
                <input
                  value={loanForm.purpose}
                  onChange={e => setLoanForm({ ...loanForm, purpose: e.target.value })}
                  placeholder="e.g. Home renovation, education"
                />
              </label>
            </div>

            <button type="submit" className="primary-btn" disabled={busy}>
              <Landmark size={15} /> {busy ? 'Submitting...' : 'Submit Loan Application'}
            </button>
          </form>
        )
      )}

      <div className="toolbar-row">
        <select
          className="filter-select"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All Loan Statuses</option>
          <option value="pending">Pending Review</option>
          <option value="active">Active</option>
          <option value="rejected">Rejected</option>
          <option value="closed">Closed</option>
        </select>

        <button type="button" className="refresh-btn" onClick={loadLoans}>
          <RefreshCw size={15} /> Refresh Loans
        </button>
      </div>

      {loading ? (
        <div className="customer-loading">Loading loans...</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Loan #</th>
                {isStaffOrAdmin && <th>Customer</th>}
                <th>Type &amp; Rate</th>
                <th>Principal</th>
                <th>Monthly EMI</th>
                <th>Remaining</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loans.length === 0 ? (
                <tr>
                  <td colSpan={isStaffOrAdmin ? 8 : 7} className="empty-cell">No loans found.</td>
                </tr>
              ) : loans.map(loan => (
                <tr key={loan._id}>
                  <td>
                    <strong>{loan.loanNumber}</strong>
                    <div className="cell-sub">{loan.linkedAccount?.accountNumber || ''} · {loan.tenureMonths}m</div>
                  </td>
                  {isStaffOrAdmin && (
                    <td>
                      <strong>{loan.customer?.name || 'Customer'}</strong>
                      <div className="cell-sub">{loan.customer?.email}</div>
                    </td>
                  )}
                  <td className="capitalize">
                    {loan.loanType} ({loan.interestRate}%)
                    {loan.purpose && <div className="cell-sub">{loan.purpose}</div>}
                  </td>
                  <td>{Number(loan.principalAmount).toFixed(2)}</td>
                  <td>{Number(loan.monthlyEmi).toFixed(2)}</td>
                  <td>
                    <strong>{Number(loan.remainingBalance).toFixed(2)}</strong>
                    <div className="cell-sub">Paid: {Number(loan.amountPaid).toFixed(2)}</div>
                  </td>
                  <td>
                    <span className={`account-status status-${loan.status === 'rejected' ? 'closed' : loan.status}`}>
                      {loan.status}
                    </span>
                  </td>
                  <td>
                    {isStaffOrAdmin && loan.status === 'pending' ? (
                      <div className="btn-row">
                        <input
                          className="inline-input-sm"
                          placeholder="Review note"
                          value={reviewNotesMap[loan._id] || ''}
                          onChange={e => setReviewNotesMap(prev => ({ ...prev, [loan._id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={busy}
                          onClick={() => handleReview(loan._id, 'approved')}
                        >
                          <CheckCircle2 size={14} /> Approve
                        </button>
                        <button
                          type="button"
                          className="danger-btn"
                          disabled={busy}
                          onClick={() => handleReview(loan._id, 'rejected')}
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </div>
                    ) : loan.status === 'active' ? (
                      <div className="btn-row">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          className="inline-input-sm"
                          placeholder={`EMI ${Number(loan.monthlyEmi).toFixed(2)}`}
                          value={repayAmountMap[loan._id] || ''}
                          onChange={e => setRepayAmountMap(prev => ({ ...prev, [loan._id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="primary-btn"
                          disabled={busy}
                          onClick={() => handleRepay(loan._id)}
                        >
                          Repay
                        </button>
                      </div>
                    ) : (
                      <span className="cell-sub">{loan.reviewNotes || '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function FixedDepositsPanel({ role, accounts = [], onDataChanged }) {
  const isStaffOrAdmin = role === 'bank_staff' || role === 'admin'
  const activeAccounts = accounts.filter(a => a.status === 'active')

  const [deposits, setDeposits] = useState([])
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [fdForm, setFdForm] = useState({
    sourceAccountId: '',
    principalAmount: '',
    tenureMonths: 12
  })

  async function loadFds() {
    setLoading(true)
    setError('')
    try {
      const res = await getFixedDeposits({ status: statusFilter })
      setDeposits(res.fixedDeposits || [])
    } catch (err) {
      setError(err.message || 'Unable to load fixed deposits.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFds()
  }, [statusFilter])

  useEffect(() => {
    if (activeAccounts.length === 0) {
      if (fdForm.sourceAccountId) {
        setFdForm(prev => ({ ...prev, sourceAccountId: '' }))
      }
      return
    }
    if (!activeAccounts.some(a => a._id === fdForm.sourceAccountId)) {
      setFdForm(prev => ({ ...prev, sourceAccountId: activeAccounts[0]._id }))
    }
  }, [accounts])

  async function handleCreateFd(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await createFixedDeposit({
        sourceAccountId: fdForm.sourceAccountId,
        principalAmount: Number(fdForm.principalAmount),
        tenureMonths: Number(fdForm.tenureMonths)
      })
      setMessage(res.message || 'Fixed deposit opened.')
      setFdForm(prev => ({ ...prev, principalAmount: '' }))
      await loadFds()
      if (onDataChanged) await onDataChanged()
    } catch (err) {
      setError(err.message || 'Unable to create fixed deposit.')
    } finally {
      setBusy(false)
    }
  }

  async function handleCloseFd(fdId) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await closeFixedDeposit(fdId)
      setMessage(res.message || 'Fixed deposit closed.')
      await loadFds()
      if (onDataChanged) await onDataChanged()
    } catch (err) {
      setError(err.message || 'Unable to close fixed deposit.')
    } finally {
      setBusy(false)
    }
  }

  const fdRate = getFdRate(fdForm.tenureMonths)
  const estMaturity = Number(fdForm.principalAmount) >= 100
    ? Math.round(Number(fdForm.principalAmount) * (1 + (fdRate / 100) * (Number(fdForm.tenureMonths) / 12)) * 100) / 100
    : 0

  return (
    <div>
      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      {activeAccounts.length === 0 ? (
        <div className="empty-accounts">
          <PiggyBank size={34} />
          <h3>Active bank account required</h3>
          <p>An active account with sufficient balance is needed to open a fixed deposit.</p>
        </div>
      ) : (
        <form className="management-panel account-form" onSubmit={handleCreateFd}>
          <div className="management-panel-heading">
            <div>
              <h3>Open Fixed Deposit</h3>
              <p>Rate: {fdRate}% p.a.{estMaturity > 0 ? ` · Est. maturity payout: ${estMaturity.toFixed(2)}` : ''}</p>
            </div>
          </div>

          <div className="management-grid">
            <label>
              Funding Account
              <select
                value={fdForm.sourceAccountId}
                onChange={e => setFdForm({ ...fdForm, sourceAccountId: e.target.value })}
                required
              >
                <option value="">Select active account...</option>
                {activeAccounts.map(acc => (
                  <option key={acc._id} value={acc._id}>
                    {acc.accountNumber} {acc.customer?.name ? `(${acc.customer.name})` : ''} — {acc.currency} {Number(acc.balance).toFixed(2)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Principal Amount (Min 100)
              <input
                type="number"
                min="100"
                step="0.01"
                value={fdForm.principalAmount}
                onChange={e => setFdForm({ ...fdForm, principalAmount: e.target.value })}
                placeholder="500.00"
                required
              />
            </label>

            <label>
              Tenure (Months)
              <select
                value={fdForm.tenureMonths}
                onChange={e => setFdForm({ ...fdForm, tenureMonths: Number(e.target.value) })}
              >
                <option value={6}>6 Months (5.5%)</option>
                <option value={12}>12 Months (6.75%)</option>
                <option value={24}>24 Months (6.75%)</option>
                <option value={36}>36 Months (7.5%)</option>
                <option value={60}>60 Months (7.5%)</option>
              </select>
            </label>
          </div>

          <button type="submit" className="primary-btn" disabled={busy}>
            <PiggyBank size={15} /> {busy ? 'Opening...' : 'Create Fixed Deposit'}
          </button>
        </form>
      )}

      <div className="toolbar-row">
        <select
          className="filter-select"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All FD Statuses</option>
          <option value="active">Active</option>
          <option value="matured">Matured</option>
          <option value="closed_early">Closed Early</option>
        </select>

        <button type="button" className="refresh-btn" onClick={loadFds}>
          <RefreshCw size={15} /> Refresh FDs
        </button>
      </div>

      {loading ? (
        <div className="customer-loading">Loading fixed deposits...</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>FD #</th>
                {isStaffOrAdmin && <th>Customer</th>}
                <th>Principal</th>
                <th>Rate &amp; Tenure</th>
                <th>Maturity Value</th>
                <th>Maturity Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {deposits.length === 0 ? (
                <tr>
                  <td colSpan={isStaffOrAdmin ? 8 : 7} className="empty-cell">No fixed deposits yet.</td>
                </tr>
              ) : deposits.map(fd => (
                <tr key={fd._id}>
                  <td>
                    <strong>{fd.fdNumber}</strong>
                    <div className="cell-sub">{fd.sourceAccount?.accountNumber || ''}</div>
                  </td>
                  {isStaffOrAdmin && (
                    <td>
                      <strong>{fd.customer?.name || 'Customer'}</strong>
                      <div className="cell-sub">{fd.customer?.email}</div>
                    </td>
                  )}
                  <td>{fd.currency} {Number(fd.principalAmount).toFixed(2)}</td>
                  <td>{fd.interestRate}% · {fd.tenureMonths}m</td>
                  <td><strong>{fd.currency} {Number(fd.maturityAmount).toFixed(2)}</strong></td>
                  <td>{new Date(fd.maturityDate).toLocaleDateString()}</td>
                  <td>
                    <span className={`account-status status-${fd.status === 'closed_early' ? 'frozen' : fd.status === 'matured' ? 'active' : 'active'}`}>
                      {fd.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    {fd.status === 'active' ? (
                      <button
                        type="button"
                        className="secondary-btn"
                        disabled={busy}
                        onClick={() => handleCloseFd(fd._id)}
                      >
                        Close / Withdraw
                      </button>
                    ) : (
                      <span className="cell-sub">Paid: {fd.currency} {Number(fd.payoutAmount).toFixed(2)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function ReportsAndMonitoringPanel() {
  const [monitorParams, setMonitorParams] = useState({ minAmount: 5000, hours: 24 })
  const [monitorData, setMonitorData] = useState(null)
  const [reportDates, setReportDates] = useState({ startDate: '', endDate: '' })
  const [txReport, setTxReport] = useState(null)
  const [accountReport, setAccountReport] = useState(null)
  const [loanReport, setLoanReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadAllReports() {
    setLoading(true)
    setError('')
    try {
      const [monRes, txRes, accRes, lnRes] = await Promise.all([
        getMonitoredTransactions(monitorParams),
        getTransactionReport(reportDates),
        getAccountActivityReport(),
        getLoanReport()
      ])
      setMonitorData(monRes)
      setTxReport(txRes)
      setAccountReport(accRes)
      setLoanReport(lnRes)
    } catch (err) {
      setError(err.message || 'Unable to load reports and monitoring data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAllReports()
  }, [])

  async function handleExport(reportType) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { blob, filename } = await downloadReportCsv(reportType)
      triggerBlobDownload(blob, filename)
      setMessage(`Report exported (${filename}).`)
    } catch (err) {
      setError(err.message || 'Unable to export report.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <div className="customer-loading">Loading monitoring &amp; reports...</div>
  }

  return (
    <div className="reports-stack">
      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="management-panel">
        <div className="management-panel-heading">
          <div>
            <h3><BarChart3 size={16} /> Deposits, Withdrawals &amp; Transfers Report</h3>
            <p>Aggregate transaction volume across the banking system.</p>
          </div>
          <div className="btn-row">
            <button type="button" className="secondary-btn" disabled={busy} onClick={() => handleExport('transactions')}>
              <FileSpreadsheet size={15} /> Export Transactions CSV
            </button>
            <button type="button" className="primary-btn" disabled={busy} onClick={() => handleExport('accounts')}>
              <FileSpreadsheet size={15} /> Export Accounts CSV
            </button>
          </div>
        </div>

        <form
          className="toolbar-row"
          onSubmit={e => {
            e.preventDefault()
            loadAllReports()
          }}
        >
          <div className="btn-row">
            <input
              type="date"
              className="filter-select"
              value={reportDates.startDate}
              onChange={e => setReportDates({ ...reportDates, startDate: e.target.value })}
            />
            <input
              type="date"
              className="filter-select"
              value={reportDates.endDate}
              onChange={e => setReportDates({ ...reportDates, endDate: e.target.value })}
            />
            <button type="submit" className="secondary-btn">
              <Search size={14} /> Update Range
            </button>
          </div>
        </form>

        <div className="kpi-grid">
          <div className="kpi-card">
            <span>Total Deposits</span>
            <strong className="text-credit">{Number(txReport?.summary?.deposits?.totalAmount || 0).toFixed(2)}</strong>
            <small>{txReport?.summary?.deposits?.count || 0} transactions</small>
          </div>
          <div className="kpi-card">
            <span>Total Withdrawals</span>
            <strong className="text-debit">{Number(txReport?.summary?.withdrawals?.totalAmount || 0).toFixed(2)}</strong>
            <small>{txReport?.summary?.withdrawals?.count || 0} transactions</small>
          </div>
          <div className="kpi-card">
            <span>Total Transfers</span>
            <strong>{Number(txReport?.summary?.transfers?.totalAmount || 0).toFixed(2)}</strong>
            <small>{txReport?.summary?.transfers?.count || 0} transfers</small>
          </div>
          <div className="kpi-card">
            <span>Loan Portfolio</span>
            <strong>
              {(loanReport?.loansByStatus || []).reduce((sum, item) => sum + item.count, 0)} loans
            </strong>
            <small>
              {(loanReport?.loansByStatus || []).map(s => `${s._id}: ${s.count}`).join(' · ') || 'No loans'}
            </small>
          </div>
        </div>

        <h4 className="subtable-title">Top Active Accounts</h4>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Account #</th>
                <th>Type</th>
                <th>Status</th>
                <th>Balance</th>
                <th>Transactions</th>
                <th>Total Volume</th>
              </tr>
            </thead>
            <tbody>
              {(accountReport?.topActiveAccounts || []).length === 0 ? (
                <tr><td colSpan="6" className="empty-cell">No account activity recorded yet.</td></tr>
              ) : accountReport.topActiveAccounts.map(acc => (
                <tr key={acc.accountId}>
                  <td><strong>{acc.accountNumber}</strong></td>
                  <td className="capitalize">{acc.accountType.replace('_', ' ')}</td>
                  <td><span className={`account-status status-${acc.status}`}>{acc.status}</span></td>
                  <td>{acc.currency} {Number(acc.balance).toFixed(2)}</td>
                  <td>{acc.transactionCount}</td>
                  <td><strong>{acc.currency} {Number(acc.totalVolume).toFixed(2)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="management-panel">
        <div className="management-panel-heading">
          <div>
            <h3><ShieldAlert size={16} /> Transaction Monitoring</h3>
            <p>High-value activity flagged above threshold ({monitorData?.flaggedCount || 0} flagged).</p>
          </div>
        </div>

        <form
          className="toolbar-row"
          onSubmit={e => {
            e.preventDefault()
            loadAllReports()
          }}
        >
          <div className="btn-row">
            <label className="inline-field">
              Min Amount
              <input
                type="number"
                min="0"
                className="filter-select"
                value={monitorParams.minAmount}
                onChange={e => setMonitorParams({ ...monitorParams, minAmount: Number(e.target.value) })}
              />
            </label>
            <label className="inline-field">
              Hours
              <input
                type="number"
                min="1"
                className="filter-select"
                value={monitorParams.hours}
                onChange={e => setMonitorParams({ ...monitorParams, hours: Number(e.target.value) })}
              />
            </label>
            <button type="submit" className="secondary-btn">Scan</button>
          </div>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Reference</th>
                <th>Account</th>
                <th>Customer</th>
                <th>Type</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {(monitorData?.flaggedTransactions || []).length === 0 ? (
                <tr><td colSpan="6" className="empty-cell">No transactions exceeded threshold in this window.</td></tr>
              ) : monitorData.flaggedTransactions.map(tx => (
                <tr key={tx._id}>
                  <td>{new Date(tx.createdAt).toLocaleString()}</td>
                  <td><strong>{tx.referenceId}</strong></td>
                  <td>{tx.account?.accountNumber || '—'}</td>
                  <td>{tx.account?.customer?.name || '—'}</td>
                  <td className="capitalize">{tx.type} ({tx.direction})</td>
                  <td><strong className="text-debit">{tx.currency} {Number(tx.amount).toFixed(2)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
