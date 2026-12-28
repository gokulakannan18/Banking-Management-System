import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  ArrowRight,
  BadgeDollarSign,
  ClipboardList,
  Landmark,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet
} from 'lucide-react'
import {
  getAdminDashboardSummary,
  getAllCustomers,
  getLoans,
  getMyAccounts,
  getTransactionReport
} from '../api'
import { formatCompactCurrency, formatRelativeTime, humanizeAuditAction } from '../utils/format'
import TransactionSummaryChart from '../components/TransactionSummaryChart'
import { EmptyState } from '../components/ui'

export default function AdminDashboard({ user, notify }) {
  const isAdmin = user?.role === 'admin'
  const [summary, setSummary] = useState(null)
  const [txReport, setTxReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const reportPromise = getTransactionReport()
      if (isAdmin) {
        const [sumRes, repRes] = await Promise.all([getAdminDashboardSummary(), reportPromise])
        setSummary(sumRes)
        setTxReport(repRes)
      } else {
        const [custRes, accRes, loanRes, repRes] = await Promise.all([
          getAllCustomers(),
          getMyAccounts(),
          getLoans(),
          reportPromise
        ])
        const accList = accRes.accounts || []
        const loanList = loanRes.loans || []
        const totalBalanceHeld = accList.reduce((sum, a) => sum + (Number(a.balance) || 0), 0)
        setSummary({
          users: { customers: custRes.count || 0 },
          accounts: { totalAccounts: accList.length, totalBalanceHeld },
          kyc: { pendingReviews: (custRes.customers || []).filter((c) => !c.profile || c.profile.kycStatus === 'pending').length },
          loans: { pendingApplications: loanList.filter((l) => l.status === 'pending').length, activeLoans: loanList.filter((l) => l.status === 'active').length },
          recentAuditLogs: []
        })
        setTxReport(repRes)
      }
    } catch (err) {
      notify?.(err.message || 'Failed to load dashboard overview.', 'error')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, notify])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (loading) {
    return (
      <div className="sb-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 60 }}>
        <div className="sb-spinner" />
        <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>Loading banking analytics...</span>
      </div>
    )
  }

  const kpis = [
    {
      label: 'Total Customers',
      value: summary?.users?.customers ?? 0,
      icon: Users,
      bg: '#F2ECFF',
      color: '#7C3AED'
    },
    {
      label: 'Total Accounts',
      value: summary?.accounts?.totalAccounts ?? 0,
      icon: Wallet,
      bg: '#E5F7F0',
      color: '#059669'
    },
    {
      label: 'Total Deposits',
      value: formatCompactCurrency(summary?.accounts?.totalBalanceHeld ?? 0, 'INR'),
      icon: BadgeDollarSign,
      bg: '#FEF4E2',
      color: '#D97706'
    },
    {
      label: 'Loan Applications',
      value: summary?.loans?.pendingApplications ?? 0,
      sub: `${summary?.loans?.activeLoans ?? 0} active`,
      icon: Landmark,
      bg: '#FDECEC',
      color: '#DC2626'
    }
  ]

  const activityIcon = (action) => {
    if (String(action).includes('ACCOUNT')) return { Icon: UserPlus, bg: '#E5F7F0', color: '#059669' }
    if (String(action).includes('LOAN')) return { Icon: Landmark, bg: '#FEF4E2', color: '#D97706' }
    if (String(action).includes('TRANSACTION')) return { Icon: ArrowLeftRight, bg: '#EBF3FF', color: '#2563EB' }
    if (String(action).includes('KYC')) return { Icon: ShieldCheck, bg: '#F2ECFF', color: '#7C3AED' }
    return { Icon: ClipboardList, bg: '#DFF5F2', color: '#0D9488' }
  }

  return (
    <>
      <section className="sb-kpi-grid">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <div className="sb-kpi-card" key={k.label}>
              <div className="sb-kpi-icon" style={{ background: k.bg, color: k.color }}>
                <Icon size={23} />
              </div>
              <div className="sb-kpi-meta">
                <strong className="tabular">{k.value}</strong>
                <span>{k.label}{k.sub ? ` · ${k.sub}` : ''}</span>
              </div>
            </div>
          )
        })}
      </section>

      <section className="sb-grid-asymmetric">
        <div className="sb-card">
          <div className="sb-card-header">
            <div className="sb-card-title">Transaction Summary</div>
            <button type="button" className="sb-link" onClick={() => navigate('/reports')}>
              Reports <ArrowRight size={15} />
            </button>
          </div>
          <TransactionSummaryChart dailyBreakdown={txReport?.dailyBreakdown || []} currency="INR" />
        </div>

        <div className="sb-card">
          <div className="sb-card-header">
            <div className="sb-card-title">Recent Activities</div>
            <button type="button" className="sb-link" onClick={() => navigate(isAdmin ? '/audit-logs' : '/customers')}>
              View All <ArrowRight size={15} />
            </button>
          </div>

          {!isAdmin ? (
            <div className="sb-form-stack" style={{ gap: 10 }}>
              <button type="button" className="sb-report-row" onClick={() => navigate('/customers')}>
                <span className="sb-report-row-icon" style={{ background: '#F2ECFF', color: '#7C3AED' }}>
                  <Users size={17} />
                </span>
                <span>Pending KYC Reviews: <strong>{summary?.kyc?.pendingReviews ?? 0}</strong></span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="sb-report-row" onClick={() => navigate('/loans')}>
                <span className="sb-report-row-icon" style={{ background: '#FEF4E2', color: '#D97706' }}>
                  <Landmark size={17} />
                </span>
                <span>Pending Loans: <strong>{summary?.loans?.pendingApplications ?? 0}</strong></span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="sb-report-row" onClick={() => navigate('/accounts')}>
                <span className="sb-report-row-icon" style={{ background: '#E5F7F0', color: '#059669' }}>
                  <Wallet size={17} />
                </span>
                <span>Manage Customer Accounts</span>
                <ArrowRight size={15} />
              </button>
            </div>
          ) : !summary?.recentAuditLogs?.length ? (
            <EmptyState icon={ClipboardList} title="No recent activities" description="Audit events appear here automatically." />
          ) : (
            <div className="sb-tx-list">
              {summary.recentAuditLogs.slice(0, 5).map((log) => {
                const { Icon, bg, color } = activityIcon(log.action)
                return (
                  <div className="sb-tx-row" key={log._id} onClick={() => navigate('/audit-logs')}>
                    <div className="sb-tx-icon" style={{ background: bg, color }}>
                      <Icon size={17} />
                    </div>
                    <div className="sb-tx-info">
                      <strong>{humanizeAuditAction(log.action)}</strong>
                      <span>
                        {log.actor?.name || 'System'} · {formatRelativeTime(log.createdAt)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
