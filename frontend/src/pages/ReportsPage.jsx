import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Download,
  Landmark,
  PiggyBank
} from 'lucide-react'
import {
  downloadReportCsv,
  getAccountActivityReport,
  getFixedDeposits,
  getLoanReport,
  getTransactionReport,
  saveBlob
} from '../api'
import { formatCurrency } from '../utils/format'
import { EmptyState, StatusBadge } from '../components/ui'

const REPORT_MENU = [
  { id: 'deposits', label: 'Deposit Report', icon: ArrowDownLeft, bg: '#E5F7F0', color: '#059669' },
  { id: 'withdrawals', label: 'Withdrawal Report', icon: ArrowUpRight, bg: '#FDECEC', color: '#DC2626' },
  { id: 'transfers', label: 'Transfer Report', icon: ArrowLeftRight, bg: '#EBF3FF', color: '#2563EB' },
  { id: 'accounts', label: 'Account Activity Report', icon: Activity, bg: '#F2ECFF', color: '#7C3AED' },
  { id: 'loans', label: 'Loan Report', icon: Landmark, bg: '#FEF4E2', color: '#D97706' },
  { id: 'fds', label: 'Fixed Deposit Report', icon: PiggyBank, bg: '#DFF5F2', color: '#0D9488' }
]

export default function ReportsPage({ notify }) {
  const [activeReport, setActiveReport] = useState('deposits')
  const [loading, setLoading] = useState(true)
  const [txReport, setTxReport] = useState(null)
  const [accountReport, setAccountReport] = useState(null)
  const [loanReport, setLoanReport] = useState(null)
  const [fdList, setFdList] = useState([])

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [tx, acc, loan, fd] = await Promise.all([
        getTransactionReport(),
        getAccountActivityReport(),
        getLoanReport(),
        getFixedDeposits()
      ])
      setTxReport(tx)
      setAccountReport(acc)
      setLoanReport(loan)
      setFdList(fd.fixedDeposits || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load reports.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function handleExport(reportType) {
    try {
      const { blob, filename } = await downloadReportCsv(reportType)
      saveBlob(blob, filename)
      notify?.(`Exported ${reportType} report CSV.`, 'success')
    } catch (err) {
      notify?.(err.message || 'Export failed.', 'error')
    }
  }

  const txTypeKey =
    activeReport === 'deposits' ? 'deposit' : activeReport === 'withdrawals' ? 'withdrawal' : 'transfer'
  const filteredDaily = (txReport?.dailyBreakdown || []).filter((r) => r._id?.type === txTypeKey)

  return (
    <div className="sb-grid-asymmetric">
      <div className="sb-card">
        <div className="sb-card-header">
          <div className="sb-card-title"><BarChart3 size={19} /> Reports</div>
        </div>
        <div className="sb-report-list">
          {REPORT_MENU.map((item) => {
            const Icon = item.icon
            const isActive = activeReport === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`sb-report-row ${isActive ? 'active' : ''}`}
                onClick={() => setActiveReport(item.id)}
              >
                <span className="sb-report-row-icon" style={{ background: item.bg, color: item.color }}>
                  <Icon size={18} />
                </span>
                <span>{item.label}</span>
                <ChevronRight size={17} style={{ color: 'var(--text-muted)' }} />
              </button>
            )
          })}
        </div>
      </div>

      <div className="sb-card">
        <div className="sb-card-header">
          <div className="sb-card-title">
            {REPORT_MENU.find((r) => r.id === activeReport)?.label}
          </div>
          {(activeReport === 'accounts' || activeReport === 'deposits' || activeReport === 'withdrawals' || activeReport === 'transfers') && (
            <button
              type="button"
              className="sb-btn sb-btn-navy sb-btn-sm"
              onClick={() => handleExport(activeReport === 'accounts' ? 'accounts' : 'transactions')}
            >
              <Download size={14} /> Export CSV
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><div className="sb-spinner" /></div>
        ) : activeReport === 'deposits' || activeReport === 'withdrawals' || activeReport === 'transfers' ? (
          <div className="sb-form-stack">
            <div className="sb-summary-strip">
              <div className="sb-summary-tile">
                <small>Deposits</small>
                <strong className="tabular sb-amount-credit">{txReport?.summary?.deposits?.count || 0} tx</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatCurrency(txReport?.summary?.deposits?.totalAmount, 'INR')}</div>
              </div>
              <div className="sb-summary-tile">
                <small>Withdrawals</small>
                <strong className="tabular sb-amount-debit">{txReport?.summary?.withdrawals?.count || 0} tx</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatCurrency(txReport?.summary?.withdrawals?.totalAmount, 'INR')}</div>
              </div>
              <div className="sb-summary-tile">
                <small>Transfers</small>
                <strong className="tabular" style={{ color: 'var(--blue-600)' }}>{txReport?.summary?.transfers?.count || 0} tx</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatCurrency(txReport?.summary?.transfers?.totalAmount, 'INR')}</div>
              </div>
            </div>
            {filteredDaily.length === 0 ? (
              <EmptyState icon={BarChart3} title={`No ${txTypeKey} entries yet`} description="Entries appear here once matching transactions occur." />
            ) : (
              <div className="sb-table-wrap">
                <table className="sb-table">
                  <thead>
                    <tr><th>Date</th><th>Count</th><th style={{ textAlign: 'right' }}>Total Volume</th></tr>
                  </thead>
                  <tbody>
                    {filteredDaily.map((row, idx) => (
                      <tr key={idx}>
                        <td><strong>{row._id?.day}</strong></td>
                        <td>{row.count}</td>
                        <td style={{ textAlign: 'right' }} className="tabular"><strong>{formatCurrency(row.totalAmount, 'INR')}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeReport === 'accounts' ? (
          <div className="sb-form-stack">
            <div className="sb-table-wrap">
              <table className="sb-table">
                <thead>
                  <tr><th>Account</th><th>Type</th><th>Status</th><th>Tx Count</th><th style={{ textAlign: 'right' }}>Volume</th></tr>
                </thead>
                <tbody>
                  {(accountReport?.topActiveAccounts || []).map((a) => (
                    <tr key={a.accountId}>
                      <td><strong className="tabular">{a.accountNumber}</strong></td>
                      <td style={{ textTransform: 'capitalize' }}>{a.accountType?.replace('_', ' ')}</td>
                      <td><StatusBadge status={a.status} /></td>
                      <td>{a.transactionCount}</td>
                      <td style={{ textAlign: 'right' }} className="tabular"><strong>{formatCurrency(a.totalVolume, a.currency)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeReport === 'loans' ? (
          <div className="sb-form-stack">
            <div className="sb-table-wrap">
              <table className="sb-table">
                <thead>
                  <tr><th>Status</th><th>Count</th><th style={{ textAlign: 'right' }}>Principal</th><th style={{ textAlign: 'right' }}>Remaining</th></tr>
                </thead>
                <tbody>
                  {(loanReport?.loansByStatus || []).map((row) => (
                    <tr key={row._id}>
                      <td><StatusBadge status={row._id} /></td>
                      <td>{row.count}</td>
                      <td style={{ textAlign: 'right' }} className="tabular">{formatCurrency(row.totalPrincipal, 'INR')}</td>
                      <td style={{ textAlign: 'right' }} className="tabular"><strong>{formatCurrency(row.totalRemaining, 'INR')}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="sb-table-wrap">
            {fdList.length === 0 ? (
              <EmptyState icon={PiggyBank} title="No fixed deposits" description="Created FDs will appear in this report." />
            ) : (
              <table className="sb-table">
                <thead>
                  <tr><th>FD Number</th><th>Customer</th><th>Rate</th><th>Status</th><th style={{ textAlign: 'right' }}>Maturity</th></tr>
                </thead>
                <tbody>
                  {fdList.map((fd) => (
                    <tr key={fd._id}>
                      <td><strong>{fd.fdNumber}</strong></td>
                      <td>{fd.customer?.name || 'Customer'}</td>
                      <td>{fd.interestRate}%</td>
                      <td><StatusBadge status={fd.status} /></td>
                      <td style={{ textAlign: 'right' }} className="tabular"><strong>{formatCurrency(fd.maturityAmount, fd.currency)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
