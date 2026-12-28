import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Filter,
  Landmark,
  ReceiptText,
  Search
} from 'lucide-react'
import { getMyAccounts, getTransactions, monitorTransactions } from '../api'
import { formatCurrency, formatDateParts } from '../utils/format'
import { EmptyState, StatusBadge } from '../components/ui'
import ReceiptModal from '../components/ReceiptModal'

export default function TransactionsPage({ user, notify }) {
  const isStaff = user?.role === 'bank_staff' || user?.role === 'admin'
  const [view, setView] = useState('history') // 'history' | 'monitor'
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [summary, setSummary] = useState({ totalCredits: 0, totalDebits: 0, netAmount: 0 })
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [receiptId, setReceiptId] = useState(null)

  const [filters, setFilters] = useState({
    search: '',
    accountId: '',
    type: '',
    direction: '',
    startDate: '',
    endDate: '',
    sort: 'newest'
  })

  const [monitorParams, setMonitorParams] = useState({ minAmount: '5000', hours: '24' })
  const [monitorData, setMonitorData] = useState(null)

  useEffect(() => {
    getMyAccounts().then((res) => setAccounts(res.accounts || [])).catch(() => {})
  }, [])

  const loadHistory = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getTransactions({ ...filters, page, limit: 12 })
      setTransactions(res.transactions || [])
      setSummary(res.summary || { totalCredits: 0, totalDebits: 0, netAmount: 0 })
      setTotalPages(res.totalPages || 1)
      setTotalCount(res.totalCount || 0)
    } catch (err) {
      notify?.(err.message || 'Failed to load transactions.', 'error')
    } finally {
      setLoading(false)
    }
  }, [filters, page, notify])

  const loadMonitor = useCallback(async () => {
    if (!isStaff) return
    setLoading(true)
    try {
      const res = await monitorTransactions(monitorParams)
      setMonitorData(res)
    } catch (err) {
      notify?.(err.message || 'Failed to monitor transactions.', 'error')
    } finally {
      setLoading(false)
    }
  }, [isStaff, monitorParams, notify])

  useEffect(() => {
    if (view === 'history') loadHistory()
    else loadMonitor()
  }, [view, loadHistory, loadMonitor])

  const displayCurrency = accounts[0]?.currency || transactions[0]?.currency || 'USD'

  return (
    <div className="sb-form-stack" style={{ gap: 20 }}>
      {isStaff && (
        <div className="sb-tabs sb-tabs-auto">
          <button type="button" className={`sb-tab ${view === 'history' ? 'active' : ''}`} onClick={() => setView('history')}>
            Transaction History
          </button>
          <button type="button" className={`sb-tab ${view === 'monitor' ? 'active' : ''}`} onClick={() => setView('monitor')}>
            High-Value Monitor
          </button>
        </div>
      )}

      {view === 'history' ? (
        <>
          <div className="sb-summary-strip">
            <div className="sb-summary-tile">
              <small>Total Credits</small>
              <strong className="tabular sb-amount-credit">+{formatCurrency(summary.totalCredits, displayCurrency)}</strong>
            </div>
            <div className="sb-summary-tile">
              <small>Total Debits</small>
              <strong className="tabular sb-amount-debit">-{formatCurrency(summary.totalDebits, displayCurrency)}</strong>
            </div>
            <div className="sb-summary-tile">
              <small>Net Flow</small>
              <strong className="tabular">{formatCurrency(summary.netAmount, displayCurrency)}</strong>
            </div>
          </div>

          <div className="sb-card">
            <div className="sb-card-header">
              <div className="sb-card-title">
                <ReceiptText size={19} /> Transaction History
              </div>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{totalCount} records</span>
            </div>

            <div className="sb-table-toolbar">
              <div className="sb-search-box">
                <div className="sb-input-wrap">
                  <span className="sb-input-icon"><Search size={16} /></span>
                  <input
                    type="text"
                    className="sb-input has-left"
                    style={{ height: 40 }}
                    placeholder="Search by reference, name or amount..."
                    value={filters.search}
                    onChange={(e) => {
                      setPage(1)
                      setFilters({ ...filters, search: e.target.value })
                    }}
                  />
                </div>
              </div>

              <button
                type="button"
                className={`sb-btn sb-btn-sm ${showFilters ? 'sb-btn-teal' : 'sb-btn-outline'}`}
                onClick={() => setShowFilters((v) => !v)}
              >
                <Filter size={15} /> Filter
              </button>
            </div>

            {showFilters && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: 'var(--bg-muted)',
                  border: '1px solid var(--border)',
                  marginBottom: 16,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 12
                }}
              >
                <select
                  className="sb-select"
                  style={{ height: 38 }}
                  value={filters.accountId}
                  onChange={(e) => { setPage(1); setFilters({ ...filters, accountId: e.target.value }) }}
                >
                  <option value="">All Accounts</option>
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>{a.accountNumber}</option>
                  ))}
                </select>
                <select
                  className="sb-select"
                  style={{ height: 38 }}
                  value={filters.type}
                  onChange={(e) => { setPage(1); setFilters({ ...filters, type: e.target.value }) }}
                >
                  <option value="">All Types</option>
                  <option value="deposit">Deposit</option>
                  <option value="withdrawal">Withdrawal</option>
                  <option value="transfer">Transfer</option>
                </select>
                <select
                  className="sb-select"
                  style={{ height: 38 }}
                  value={filters.direction}
                  onChange={(e) => { setPage(1); setFilters({ ...filters, direction: e.target.value }) }}
                >
                  <option value="">Credit &amp; Debit</option>
                  <option value="credit">Credit Only</option>
                  <option value="debit">Debit Only</option>
                </select>
                <input
                  type="date"
                  className="sb-input"
                  style={{ height: 38 }}
                  value={filters.startDate}
                  onChange={(e) => { setPage(1); setFilters({ ...filters, startDate: e.target.value }) }}
                />
                <input
                  type="date"
                  className="sb-input"
                  style={{ height: 38 }}
                  value={filters.endDate}
                  onChange={(e) => { setPage(1); setFilters({ ...filters, endDate: e.target.value }) }}
                />
                <select
                  className="sb-select"
                  style={{ height: 38 }}
                  value={filters.sort}
                  onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="amount_desc">Amount: High to Low</option>
                  <option value="amount_asc">Amount: Low to High</option>
                </select>
              </div>
            )}

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
            ) : transactions.length === 0 ? (
              <EmptyState icon={ReceiptText} title="No matching transactions" description="Try clearing your search or adjusting filter dates." />
            ) : (
              <>
                <div className="sb-table-wrap">
                  <table className="sb-table">
                    <thead>
                      <tr>
                        <th>Date &amp; Time</th>
                        <th>Description</th>
                        <th>Type</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                        <th style={{ textAlign: 'right' }}>Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((tx) => {
                        const { date, time } = formatDateParts(tx.createdAt)
                        const isCredit = tx.direction === 'credit'
                        const Icon = tx.type === 'deposit' ? Landmark : tx.type === 'transfer' ? ArrowLeftRight : CreditCard
                        const iconBg = tx.type === 'deposit' ? '#E5F7F0' : tx.type === 'transfer' ? '#EBF3FF' : '#FDECEC'
                        const iconColor = tx.type === 'deposit' ? '#059669' : tx.type === 'transfer' ? '#2563EB' : '#DC2626'
                        return (
                          <tr key={tx._id}>
                            <td>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>{date}</div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{time}</div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <span className="sb-tx-icon" style={{ width: 32, height: 32, background: iconBg, color: iconColor }}>
                                  <Icon size={15} />
                                </span>
                                <div>
                                  <div style={{ fontWeight: 600 }}>{tx.description || `${tx.type} transaction`}</div>
                                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                    {tx.account?.accountNumber} · {tx.referenceId}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td><StatusBadge status={tx.type} /></td>
                            <td style={{ textAlign: 'right' }}>
                              <strong className={`tabular ${isCredit ? 'sb-amount-credit' : 'sb-amount-debit'}`}>
                                {isCredit ? '+' : '-'}{formatCurrency(tx.amount, tx.currency)}
                              </strong>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button type="button" className="sb-btn sb-btn-outline sb-btn-sm" onClick={() => setReceiptId(tx._id)}>
                                View
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="sb-pagination">
                  <span>Page {page} of {totalPages}</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="sb-btn sb-btn-outline sb-btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                      <ChevronLeft size={14} /> Prev
                    </button>
                    <button type="button" className="sb-btn sb-btn-outline sb-btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                      Next <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="sb-card">
          <div className="sb-card-header">
            <div className="sb-card-title">
              <AlertTriangle size={19} style={{ color: 'var(--amber-600)' }} /> Flagged High-Value Transactions
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="number"
                className="sb-input"
                style={{ width: 130, height: 38 }}
                placeholder="Min Amount"
                value={monitorParams.minAmount}
                onChange={(e) => setMonitorParams({ ...monitorParams, minAmount: e.target.value })}
              />
              <select
                className="sb-select"
                style={{ width: 130, height: 38 }}
                value={monitorParams.hours}
                onChange={(e) => setMonitorParams({ ...monitorParams, hours: e.target.value })}
              >
                <option value="24">Last 24 hrs</option>
                <option value="72">Last 3 days</option>
                <option value="168">Last 7 days</option>
                <option value="720">Last 30 days</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
          ) : !monitorData?.flaggedTransactions?.length ? (
            <EmptyState icon={AlertTriangle} title="No flagged transactions" description="No transactions crossed the configured threshold in this window." />
          ) : (
            <div className="sb-table-wrap">
              <table className="sb-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Account / Holder</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {monitorData.flaggedTransactions.map((tx) => (
                    <tr key={tx._id}>
                      <td><strong>{tx.referenceId}</strong></td>
                      <td>
                        <div>{tx.account?.accountNumber}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{tx.account?.customer?.name}</div>
                      </td>
                      <td><StatusBadge status={tx.type} /></td>
                      <td style={{ textAlign: 'right' }} className="tabular">
                        <strong>{formatCurrency(tx.amount, tx.currency)}</strong>
                      </td>
                      <td>
                        <button type="button" className="sb-btn sb-btn-outline sb-btn-sm" onClick={() => setReceiptId(tx._id)}>
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ReceiptModal transactionId={receiptId} onClose={() => setReceiptId(null)} notify={notify} />
    </div>
  )
}
