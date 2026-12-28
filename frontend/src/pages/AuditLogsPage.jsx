import { useCallback, useEffect, useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { getAdminAuditLogs } from '../api'
import { formatDateTime, humanizeAuditAction } from '../utils/format'
import { EmptyState } from '../components/ui'

const ACTIONS = [
  'USER_CREATED',
  'ROLE_UPDATED',
  'STATUS_UPDATED',
  'PASSWORD_CHANGED',
  'PROFILE_UPDATED',
  'KYC_UPDATED',
  'ACCOUNT_CREATED',
  'ACCOUNT_STATUS_UPDATED',
  'LIMITS_UPDATED',
  'TRANSACTION_CREATED',
  'BENEFICIARY_ADDED',
  'BENEFICIARY_UPDATED',
  'BENEFICIARY_DELETED',
  'LOAN_APPLIED',
  'LOAN_REVIEWED',
  'LOAN_REPAID',
  'FD_CREATED',
  'FD_CLOSED'
]

export default function AuditLogsPage({ notify }) {
  const [logs, setLogs] = useState([])
  const [action, setAction] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getAdminAuditLogs({ action, limit: 100 })
      setLogs(res.logs || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load audit logs.', 'error')
    } finally {
      setLoading(false)
    }
  }, [action, notify])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="sb-card">
      <div className="sb-card-header">
        <div className="sb-card-title"><ClipboardList size={19} /> Audit Logs</div>
        <select className="sb-select" style={{ width: 220, height: 38 }} value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All Actions</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>{humanizeAuditAction(a)}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
      ) : logs.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No audit logs found" description="System and user actions are automatically recorded here." />
      ) : (
        <div className="sb-table-wrap">
          <table className="sb-table">
            <thead>
              <tr><th>Timestamp</th><th>Action</th><th>Actor</th><th>Target User</th><th>Details</th></tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{formatDateTime(log.createdAt)}</td>
                  <td><span className="sb-badge sb-badge-transfer">{humanizeAuditAction(log.action)}</span></td>
                  <td>
                    <strong>{log.actor?.name || 'System'}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{log.actor?.role}</div>
                  </td>
                  <td>{log.targetUser?.name || '—'}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {log.details ? Object.entries(log.details).map(([k, v]) => `${k}: ${v}`).join(' · ') : '—'}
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
