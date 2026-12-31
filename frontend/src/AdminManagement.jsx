import { useEffect, useState } from 'react'
import { Users, ClipboardList, UserPlus, RefreshCw, Search, RotateCcw } from 'lucide-react'
import {
  createAdminUser,
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
  getAdminAuditLogs,
  getAdminDashboardSummary
} from './api'

const DEFAULT_AUDIT_FILTERS = {
  action: '',
  startDate: '',
  endDate: ''
}

export default function AdminManagement({ currentUser, forcedTab, onTabChange }) {
  const [activeTab, setActiveTab] = useState(forcedTab || 'users')
  const [users, setUsers] = useState([])
  const [logs, setLogs] = useState([])
  const [summary, setSummary] = useState(null)
  const [roleFilter, setRoleFilter] = useState('')
  const [auditFilters, setAuditFilters] = useState(DEFAULT_AUDIT_FILTERS)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'bank_staff'
  })

  useEffect(() => {
    if (forcedTab) setActiveTab(forcedTab)
  }, [forcedTab])

  function selectTab(tab) {
    setActiveTab(tab)
    if (onTabChange) onTabChange(tab)
  }

  async function loadAdminData(nextAuditFilters = auditFilters) {
    setLoading(true)
    setError('')
    try {
      const [usersRes, logsRes, summaryRes] = await Promise.all([
        getAdminUsers({ role: roleFilter }),
        getAdminAuditLogs(nextAuditFilters),
        getAdminDashboardSummary()
      ])
      setUsers(usersRes.users || [])
      setLogs(logsRes.logs || [])
      setSummary(summaryRes || null)
    } catch (err) {
      setError(err.message || 'Unable to load admin records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAdminData()
  }, [roleFilter])

  async function handleCreateUser(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await createAdminUser(newUser)
      setMessage(res.message || 'User created successfully.')
      setNewUser({ name: '', email: '', password: '', role: 'bank_staff' })
      await loadAdminData()
    } catch (err) {
      setError(err.message || 'Unable to create user.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRoleChange(userId, role) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await updateAdminUserRole(userId, role)
      setMessage(res.message || 'Role updated.')
      await loadAdminData()
    } catch (err) {
      setError(err.message || 'Unable to update role.')
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleStatus(userId, currentStatus) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await updateAdminUserStatus(userId, !currentStatus)
      setMessage(res.message || 'Status updated.')
      await loadAdminData()
    } catch (err) {
      setError(err.message || 'Unable to update status.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="customer-management">
      <div className="customer-heading">
        <div>
          <span className="form-kicker">ADMINISTRATION</span>
          <h2>Role Access, Overview &amp; Audit Logs</h2>
          <p>Monitor bank metrics, provision Bank Staff and Admin accounts, manage roles, and inspect audit logs.</p>
        </div>

        <button type="button" className="refresh-btn" onClick={() => loadAdminData()}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {summary && (
        <div className="kpi-grid" style={{ marginBottom: 22 }}>
          <div className="kpi-card">
            <span>Users</span>
            <strong>{(summary.users?.customers || 0) + (summary.users?.bankStaff || 0) + (summary.users?.admins || 0)}</strong>
            <small>{summary.users?.customers || 0} customers · {summary.users?.bankStaff || 0} staff · {summary.users?.admins || 0} admins</small>
          </div>
          <div className="kpi-card">
            <span>Bank Accounts</span>
            <strong>{summary.accounts?.totalAccounts || 0}</strong>
            <small>{summary.accounts?.byStatus?.active || 0} active · {summary.accounts?.byStatus?.pending || 0} pending · {summary.accounts?.byStatus?.frozen || 0} frozen</small>
          </div>
          <div className="kpi-card">
            <span>Total Balance Held</span>
            <strong className="text-credit">{Number(summary.accounts?.totalBalanceHeld || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            <small>Across all customer accounts</small>
          </div>
          <div className="kpi-card">
            <span>Pending Reviews &amp; Products</span>
            <strong>{(summary.kyc?.pendingReviews || 0) + (summary.loans?.pendingApplications || 0)}</strong>
            <small>{summary.kyc?.pendingReviews || 0} KYC · {summary.loans?.pendingApplications || 0} loans · {summary.fixedDeposits?.activeCount || 0} active FDs</small>
          </div>
        </div>
      )}

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="customer-tabs">
        <button
          type="button"
          className={activeTab === 'users' ? 'active' : ''}
          onClick={() => selectTab('users')}
        >
          <Users size={17} /> Users &amp; Roles ({users.length})
        </button>
        <button
          type="button"
          className={activeTab === 'audit' ? 'active' : ''}
          onClick={() => selectTab('audit')}
        >
          <ClipboardList size={17} /> Audit Logs ({logs.length})
        </button>
      </div>

      {loading ? (
        <div className="customer-loading">Loading administrator console...</div>
      ) : activeTab === 'users' ? (
        <div>
          <form className="management-panel account-form" onSubmit={handleCreateUser}>
            <h3><UserPlus size={16} /> Provision Bank Staff or Admin</h3>
            <div className="management-grid">
              <label>
                Full Name
                <input
                  value={newUser.name}
                  onChange={e => setNewUser({ ...newUser, name: e.target.value })}
                  placeholder="Enter full name"
                  required
                />
              </label>

              <label>
                Email Address
                <input
                  type="email"
                  value={newUser.email}
                  onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="staff@northstarbank.com"
                  required
                />
              </label>

              <label>
                Temporary Password
                <input
                  type="password"
                  minLength={8}
                  value={newUser.password}
                  onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                  placeholder="At least 8 characters"
                  required
                />
              </label>

              <label>
                Role
                <select
                  value={newUser.role}
                  onChange={e => setNewUser({ ...newUser, role: e.target.value })}
                >
                  <option value="bank_staff">Bank Staff</option>
                  <option value="admin">Administrator</option>
                </select>
              </label>
            </div>
            <button className="primary-btn" type="submit" disabled={busy}>
              <UserPlus size={16} /> {busy ? 'Creating...' : 'Create Staff / Admin User'}
            </button>
          </form>

          <div className="toolbar-row">
            <select
              className="filter-select"
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
            >
              <option value="">All Roles</option>
              <option value="customer">Customers</option>
              <option value="bank_staff">Bank Staff</option>
              <option value="admin">Administrators</option>
            </select>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Change Role</th>
                  <th>Access</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => {
                  const isSelf = String(u.id) === String(currentUser?.id)
                  return (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong>
                        <div className="cell-sub">{u.email}</div>
                      </td>
                      <td>
                        <span className="role-chip">{u.role}</span>
                      </td>
                      <td>
                        <span className={`account-status ${u.isActive ? 'status-active' : 'status-closed'}`}>
                          {u.isActive ? 'active' : 'deactivated'}
                        </span>
                      </td>
                      <td>
                        <select
                          className="inline-select"
                          value={u.role}
                          disabled={busy || isSelf}
                          onChange={e => handleRoleChange(u.id, e.target.value)}
                        >
                          <option value="customer">customer</option>
                          <option value="bank_staff">bank_staff</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={u.isActive ? 'danger-btn' : 'secondary-btn'}
                          disabled={busy || isSelf}
                          onClick={() => handleToggleStatus(u.id, u.isActive)}
                        >
                          {isSelf ? 'Current Admin' : u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div>
          <form
            className="toolbar-row"
            onSubmit={e => {
              e.preventDefault()
              loadAdminData(auditFilters)
            }}
          >
            <div className="btn-row">
              <select
                className="filter-select"
                value={auditFilters.action}
                onChange={e => setAuditFilters({ ...auditFilters, action: e.target.value })}
              >
                <option value="">All Actions</option>
                {[
                  'ADMIN_SEEDED', 'USER_CREATED', 'ROLE_UPDATED', 'STATUS_UPDATED', 'PASSWORD_CHANGED',
                  'PROFILE_UPDATED', 'KYC_UPDATED', 'ACCOUNT_CREATED', 'ACCOUNT_STATUS_UPDATED',
                  'LIMITS_UPDATED', 'TRANSACTION_CREATED', 'BENEFICIARY_ADDED', 'BENEFICIARY_UPDATED',
                  'BENEFICIARY_DELETED', 'LOAN_APPLIED', 'LOAN_REVIEWED', 'LOAN_REPAID',
                  'FD_CREATED', 'FD_CLOSED'
                ].map(act => (
                  <option key={act} value={act}>{act}</option>
                ))}
              </select>

              <input
                type="date"
                className="filter-select"
                value={auditFilters.startDate}
                onChange={e => setAuditFilters({ ...auditFilters, startDate: e.target.value })}
              />

              <input
                type="date"
                className="filter-select"
                value={auditFilters.endDate}
                onChange={e => setAuditFilters({ ...auditFilters, endDate: e.target.value })}
              />

              <button type="submit" className="secondary-btn" disabled={busy}>
                <Search size={14} /> Filter
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setAuditFilters(DEFAULT_AUDIT_FILTERS)
                  loadAdminData(DEFAULT_AUDIT_FILTERS)
                }}
              >
                <RotateCcw size={14} /> Reset
              </button>
            </div>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="empty-cell">No audit logs matched your filters.</td>
                  </tr>
                ) : logs.map(log => (
                  <tr key={log._id}>
                    <td>{new Date(log.createdAt).toLocaleString()}</td>
                    <td><span className="role-chip">{log.action}</span></td>
                    <td>{log.actor ? `${log.actor.name} (${log.actor.role})` : 'System'}</td>
                    <td>{log.targetUser ? `${log.targetUser.name} (${log.targetUser.email})` : '—'}</td>
                    <td className="cell-sub">{JSON.stringify(log.details || {})}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
