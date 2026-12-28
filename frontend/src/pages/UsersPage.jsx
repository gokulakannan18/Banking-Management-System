import { useCallback, useEffect, useState } from 'react'
import { Plus, ShieldCheck } from 'lucide-react'
import {
  createAdminUser,
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus
} from '../api'
import { EmptyState, Modal, StatusBadge } from '../components/ui'

export default function UsersPage({ user: currentUser, notify }) {
  const [users, setUsers] = useState([])
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'bank_staff' })

  const loadUsers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getAdminUsers({ role: roleFilter, isActive: statusFilter })
      setUsers(res.users || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load users.', 'error')
    } finally {
      setLoading(false)
    }
  }, [roleFilter, statusFilter, notify])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  async function handleCreate(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await createAdminUser(form)
      notify?.(res.message || 'User created!', 'success')
      setCreateOpen(false)
      setForm({ name: '', email: '', password: '', role: 'bank_staff' })
      loadUsers()
    } catch (err) {
      notify?.(err.message || 'Failed to create user.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleRoleChange(id, role) {
    try {
      const res = await updateAdminUserRole(id, role)
      notify?.(res.message || 'Role updated.', 'success')
      loadUsers()
    } catch (err) {
      notify?.(err.message || 'Failed to change role.', 'error')
    }
  }

  async function handleToggleActive(u) {
    const id = u._id || u.id
    try {
      const res = await updateAdminUserStatus(id, u.isActive === false)
      notify?.(res.message || 'User status updated.', 'success')
      loadUsers()
    } catch (err) {
      notify?.(err.message || 'Failed to update status.', 'error')
    }
  }

  return (
    <div className="sb-card">
      <div className="sb-card-header">
        <div className="sb-card-title"><ShieldCheck size={19} /> User Access Management</div>
        <button type="button" className="sb-btn sb-btn-teal sb-btn-sm" onClick={() => setCreateOpen(true)}>
          <Plus size={15} /> Create Staff / Admin
        </button>
      </div>

      <div className="sb-table-toolbar">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select className="sb-select" style={{ width: 160, height: 40 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All Roles</option>
            <option value="customer">Customer</option>
            <option value="bank_staff">Bank Staff</option>
            <option value="admin">Admin</option>
          </select>
          <select className="sb-select" style={{ width: 160, height: 40 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
      ) : users.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No users matched" description="Adjust role or status filters to see accounts." />
      ) : (
        <div className="sb-table-wrap">
          <table className="sb-table">
            <thead>
              <tr><th>User</th><th>Role</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const id = u._id || u.id
                const isSelf = id === (currentUser?._id || currentUser?.id)
                return (
                  <tr key={id}>
                    <td>
                      <strong>{u.name} {isSelf && <small style={{ color: 'var(--teal-600)' }}>(You)</small>}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
                    </td>
                    <td>
                      {isSelf ? (
                        <StatusBadge status={u.role} />
                      ) : (
                        <select
                          className="sb-select"
                          style={{ width: 140, height: 34, fontSize: 12.5 }}
                          value={u.role}
                          onChange={(e) => handleRoleChange(id, e.target.value)}
                        >
                          <option value="customer">Customer</option>
                          <option value="bank_staff">Bank Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                      )}
                    </td>
                    <td><StatusBadge status={u.isActive === false ? 'inactive' : 'active'} /></td>
                    <td style={{ textAlign: 'right' }}>
                      {!isSelf && (
                        <button
                          type="button"
                          className={`sb-btn sb-btn-sm ${u.isActive === false ? 'sb-btn-success' : 'sb-btn-danger'}`}
                          onClick={() => handleToggleActive(u)}
                        >
                          {u.isActive === false ? 'Activate' : 'Deactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Create Staff or Admin Account" subtitle="New accounts require password change on first login" onClose={() => setCreateOpen(false)}>
        <form className="sb-form-stack" onSubmit={handleCreate}>
          <div className="sb-field">
            <label className="sb-label">Full Name</label>
            <input className="sb-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="sb-field">
            <label className="sb-label">Email Address</label>
            <input type="email" className="sb-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="sb-field">
            <label className="sb-label">Temporary Password (min 8 chars)</label>
            <input type="password" className="sb-input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          <div className="sb-field">
            <label className="sb-label">Role</label>
            <select className="sb-select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="bank_staff">Bank Staff</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={busy}>
            {busy ? 'Creating...' : 'Create Account'}
          </button>
        </form>
      </Modal>
    </div>
  )
}
