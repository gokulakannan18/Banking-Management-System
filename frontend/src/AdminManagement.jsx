import { useEffect, useState } from 'react'
import { Users, ClipboardList, UserPlus, RefreshCw } from 'lucide-react'
import {
  createAdminUser,
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
  getAdminAuditLogs
} from './api'

export default function AdminManagement({ currentUser, forcedTab }) {
  const [activeTab, setActiveTab] = useState(forcedTab || 'users')
  const [users, setUsers] = useState([])
  const [logs, setLogs] = useState([])
  const [roleFilter, setRoleFilter] = useState('')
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

  async function loadAdminData() {
    setLoading(true)
    setError('')
    try {
      const [usersRes, logsRes] = await Promise.all([
        getAdminUsers({ role: roleFilter }),
        getAdminAuditLogs()
      ])
      setUsers(usersRes.users || [])
      setLogs(logsRes.logs || [])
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
          <h2>Role Access & Staff Management</h2>
          <p>Provision Bank Staff and Admin accounts, manage roles, and inspect audit logs.</p>
        </div>

        <button type="button" className="refresh-btn" onClick={loadAdminData}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="customer-tabs">
        <button
          type="button"
          className={activeTab === 'users' ? 'active' : ''}
          onClick={() => setActiveTab('users')}
        >
          <Users size={17} /> Users & Roles ({users.length})
        </button>
        <button
          type="button"
          className={activeTab === 'audit' ? 'active' : ''}
          onClick={() => setActiveTab('audit')}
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
                  <td colSpan="5" className="empty-cell">No audit logs recorded yet.</td>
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
      )}
    </section>
  )
}
