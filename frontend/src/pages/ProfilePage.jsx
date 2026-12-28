import { useEffect, useState } from 'react'
import { LockKeyhole, ShieldCheck, UserRound } from 'lucide-react'
import { changePasswordRequest, getCustomerProfile, updateCustomerProfile } from '../api'
import { ROLE_LABELS } from '../utils/format'
import { StatusBadge } from '../components/ui'

export default function ProfilePage({ user, onUserUpdated, notify }) {
  const isCustomer = user?.role === 'customer'
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isCustomer)
  const [saving, setSaving] = useState(false)
  const [pwBusy, setPwBusy] = useState(false)

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: '',
    dateOfBirth: '',
    idType: 'national_id',
    idNumber: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: ''
  })

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })

  useEffect(() => {
    if (!isCustomer) return
    getCustomerProfile()
      .then((res) => {
        const p = res.profile
        setProfile(p)
        setForm({
          name: res.user?.name || user?.name || '',
          phone: p?.phone || '',
          dateOfBirth: p?.dateOfBirth ? String(p.dateOfBirth).slice(0, 10) : '',
          idType: p?.idType || 'national_id',
          idNumber: p?.idNumber || '',
          street: p?.address?.street || '',
          city: p?.address?.city || '',
          state: p?.address?.state || '',
          postalCode: p?.address?.postalCode || '',
          country: p?.address?.country || ''
        })
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [isCustomer, user?.name])

  async function handleSaveProfile(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await updateCustomerProfile({
        name: form.name,
        phone: form.phone,
        dateOfBirth: form.dateOfBirth || null,
        idType: form.idType,
        idNumber: form.idNumber,
        address: {
          street: form.street,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country
        }
      })
      setProfile(res.profile)
      if (res.user) {
        localStorage.setItem('banking_user', JSON.stringify(res.user))
        onUserUpdated?.(res.user)
      }
      notify?.(res.message || 'Profile saved!', 'success')
    } catch (err) {
      notify?.(err.message || 'Failed to save profile.', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handlePassword(e) {
    e.preventDefault()
    if (pwForm.newPassword.length < 8) {
      return notify?.('New password must be at least 8 characters.', 'error')
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      return notify?.('New passwords do not match.', 'error')
    }
    setPwBusy(true)
    try {
      const res = await changePasswordRequest(pwForm.currentPassword, pwForm.newPassword)
      if (res.user) {
        localStorage.setItem('banking_user', JSON.stringify(res.user))
        onUserUpdated?.(res.user)
      }
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      notify?.(res.message || 'Password updated!', 'success')
    } catch (err) {
      notify?.(err.message || 'Failed to update password.', 'error')
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <div className="sb-grid-asymmetric">
      <div className="sb-card">
        <div className="sb-card-header">
          <div className="sb-card-title"><UserRound size={19} /> Account Profile</div>
          {isCustomer && <StatusBadge status={profile?.kycStatus || 'pending'} />}
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="sb-spinner" /></div>
        ) : !isCustomer ? (
          <div className="sb-receipt-box">
            <div className="sb-receipt-row"><span>Full Name</span><strong>{user?.name}</strong></div>
            <div className="sb-receipt-row"><span>Email</span><strong>{user?.email}</strong></div>
            <div className="sb-receipt-row"><span>Role</span><strong>{ROLE_LABELS[user?.role]}</strong></div>
            <div className="sb-receipt-row"><span>Account Status</span><StatusBadge status={user?.isActive === false ? 'inactive' : 'active'} /></div>
          </div>
        ) : (
          <form className="sb-form-stack" onSubmit={handleSaveProfile}>
            <div className="sb-form-grid">
              <div className="sb-field">
                <label className="sb-label">Full Name</label>
                <input className="sb-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="sb-field">
                <label className="sb-label">Email Address</label>
                <input className="sb-input" value={user?.email || ''} disabled />
              </div>
            </div>

            <div className="sb-form-grid">
              <div className="sb-field">
                <label className="sb-label">Phone Number</label>
                <input className="sb-input" placeholder="+91 98765 43210" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="sb-field">
                <label className="sb-label">Date of Birth</label>
                <input type="date" className="sb-input" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
              </div>
            </div>

            <div className="sb-form-grid">
              <div className="sb-field">
                <label className="sb-label">ID Document Type</label>
                <select className="sb-select" value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })}>
                  <option value="national_id">National ID</option>
                  <option value="passport">Passport</option>
                  <option value="driving_license">Driving License</option>
                  <option value="tax_id">Tax ID / PAN</option>
                </select>
              </div>
              <div className="sb-field">
                <label className="sb-label">ID Number</label>
                <input className="sb-input" value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} />
              </div>
            </div>

            <div className="sb-field">
              <label className="sb-label">Street Address</label>
              <input className="sb-input" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
            </div>

            <div className="sb-form-grid">
              <div className="sb-field">
                <label className="sb-label">City</label>
                <input className="sb-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div className="sb-field">
                <label className="sb-label">State</label>
                <input className="sb-input" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </div>
            </div>

            <div className="sb-form-grid">
              <div className="sb-field">
                <label className="sb-label">Postal Code</label>
                <input className="sb-input" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
              </div>
              <div className="sb-field">
                <label className="sb-label">Country</label>
                <input className="sb-input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
              </div>
            </div>

            {profile?.kycNotes && (
              <div className="sb-alert sb-alert-info">
                <ShieldCheck size={16} />
                <span>KYC Note: {profile.kycNotes}</span>
              </div>
            )}

            <button type="submit" className="sb-btn sb-btn-teal sb-btn-full" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile & KYC Details'}
            </button>
          </form>
        )}
      </div>

      <div className="sb-card">
        <div className="sb-card-header">
          <div className="sb-card-title"><LockKeyhole size={19} /> Security &amp; Password</div>
        </div>
        <form className="sb-form-stack" onSubmit={handlePassword}>
          <div className="sb-field">
            <label className="sb-label">Current Password</label>
            <input
              type="password"
              className="sb-input"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">New Password (min 8 chars)</label>
            <input
              type="password"
              className="sb-input"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">Confirm New Password</label>
            <input
              type="password"
              className="sb-input"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              required
            />
          </div>
          <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={pwBusy}>
            {pwBusy ? 'Updating...' : 'Change Password'}
          </button>
        </form>
      </div>
    </div>
  )
}
