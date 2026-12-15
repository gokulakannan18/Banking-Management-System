
import { useEffect, useState } from 'react'
import {
  UserRound, CreditCard, Plus, Save, X, RefreshCw,
  ShieldCheck, MapPin, Calendar, Phone, Hash, Building2
} from 'lucide-react'

import {
  getCustomerProfile,
  updateCustomerProfile,
  getMyAccounts,
  createBankAccount
} from './api'

export default function CustomerManagement({ user }) {
  const [activeTab, setActiveTab] = useState('profile')
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState({})
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showAccountForm, setShowAccountForm] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [accountForm, setAccountForm] = useState({
    accountType: 'savings',
    initialDeposit: 0,
    currency: 'USD',
    branchName: 'Main Branch'
  })

  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const [profileData, accountData] = await Promise.all([
        getCustomerProfile(),
        getMyAccounts()
      ])

      setProfile(profileData.profile || {})
      setForm({
        name: profileData.user?.name || '',
        phone: profileData.profile?.phone || '',
        dateOfBirth: profileData.profile?.dateOfBirth
          ? profileData.profile.dateOfBirth.slice(0, 10)
          : '',
        address: {
          street: profileData.profile?.address?.street || '',
          city: profileData.profile?.address?.city || '',
          state: profileData.profile?.address?.state || '',
          postalCode: profileData.profile?.address?.postalCode || '',
          country: profileData.profile?.address?.country || ''
        },
        idType: profileData.profile?.idType || 'national_id',
        idNumber: profileData.profile?.idNumber || ''
      })

      setAccounts(accountData.accounts || [])
    } catch (err) {
      setError(err.message || 'Unable to load customer information.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  function updateField(field, value) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  function updateAddress(field, value) {
    setForm(previous => ({
      ...previous,
      address: { ...previous.address, [field]: value }
    }))
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const result = await updateCustomerProfile(form)

      setProfile(result.profile || {})
      setForm(previous => ({
        ...previous,
        name: result.user?.name || previous.name
      }))

      if (result.user) {
        localStorage.setItem('banking_user', JSON.stringify(result.user))
      }

      setMessage(result.message || 'Profile updated successfully.')
    } catch (err) {
      setError(err.message || 'Unable to save profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handleCreateAccount(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const result = await createBankAccount({
        ...accountForm,
        initialDeposit: Number(accountForm.initialDeposit)
      })

      setMessage(result.message || 'Account application submitted.')
      setShowAccountForm(false)

      setAccountForm({
        accountType: 'savings',
        initialDeposit: 0,
        currency: 'USD',
        branchName: 'Main Branch'
      })

      await loadData()
    } catch (err) {
      setError(err.message || 'Unable to create account.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="customer-loading">Loading customer information...</div>
  }

  const kycStatus = profile?.kycStatus || 'pending'

  return (
    <section className="customer-management">

      <div className="customer-heading">
        <div>
          <span className="form-kicker">CUSTOMER SERVICES</span>
          <h2>Profile & Account Management</h2>
          <p>Manage your personal information and bank accounts.</p>
        </div>

        <button className="refresh-btn" onClick={loadData}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="customer-tabs">
        <button
          className={activeTab === 'profile' ? 'active' : ''}
          onClick={() => setActiveTab('profile')}
        >
          <UserRound size={17} /> My Profile
        </button>

        <button
          className={activeTab === 'accounts' ? 'active' : ''}
          onClick={() => setActiveTab('accounts')}
        >
          <CreditCard size={17} /> My Accounts
        </button>
      </div>

      {activeTab === 'profile' && (
        <form className="management-panel" onSubmit={handleSaveProfile}>

          <div className="management-panel-heading">
            <div>
              <h3>Personal Information</h3>
              <p>Keep your customer details up to date.</p>
            </div>

            <span className={`kyc-status status-${kycStatus}`}>
              <ShieldCheck size={15} />
              KYC: {kycStatus}
            </span>
          </div>

          <div className="management-grid">
            <label>
              Full Name
              <input
                value={form.name || ''}
                onChange={e => updateField('name', e.target.value)}
                required
                minLength={2}
              />
            </label>

            <label>
              Email Address
              <input value={user?.email || ''} disabled />
            </label>

            <label>
              Phone Number
              <input
                value={form.phone || ''}
                onChange={e => updateField('phone', e.target.value)}
                placeholder="Enter phone number"
              />
            </label>

            <label>
              Date of Birth
              <input
                type="date"
                value={form.dateOfBirth || ''}
                onChange={e => updateField('dateOfBirth', e.target.value)}
              />
            </label>
          </div>

          <div className="management-subheading">
            <MapPin size={18} />
            <h3>Address Information</h3>
          </div>

          <div className="management-grid">
            {[
              ['street', 'Street'],
              ['city', 'City'],
              ['state', 'State'],
              ['postalCode', 'Postal Code'],
              ['country', 'Country']
            ].map(([field, label]) => (
              <label key={field}>
                {label}
                <input
                  value={form.address?.[field] || ''}
                  onChange={e => updateAddress(field, e.target.value)}
                  placeholder={`Enter ${label.toLowerCase()}`}
                />
              </label>
            ))}
          </div>

          <div className="management-subheading">
            <ShieldCheck size={18} />
            <h3>Identity Information</h3>
          </div>

          <div className="management-grid">
            <label>
              ID Type
              <select
                value={form.idType || 'national_id'}
                onChange={e => updateField('idType', e.target.value)}
              >
                <option value="national_id">National ID</option>
                <option value="passport">Passport</option>
                <option value="driving_license">Driving License</option>
                <option value="tax_id">Tax ID</option>
              </select>
            </label>

            <label>
              ID Number
              <input
                value={form.idNumber || ''}
                onChange={e => updateField('idNumber', e.target.value)}
                placeholder="Enter ID number"
              />
            </label>
          </div>

          {profile?.kycNotes && (
            <p className="kyc-notes">
              KYC review note: {profile.kycNotes}
            </p>
          )}

          <div className="management-actions">
            <button className="primary-btn" type="submit" disabled={saving}>
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'accounts' && (
        <div className="accounts-section">

          <div className="accounts-heading">
            <div>
              <h3>Your Bank Accounts</h3>
              <p>View your accounts and track their status.</p>
            </div>

            <button
              className="primary-btn"
              onClick={() => setShowAccountForm(value => !value)}
            >
              {showAccountForm ? <X size={16} /> : <Plus size={16} />}
              {showAccountForm ? 'Cancel' : 'Apply for Account'}
            </button>
          </div>

          {showAccountForm && (
            <form className="management-panel account-form" onSubmit={handleCreateAccount}>
              <h3>New Account Application</h3>

              <div className="management-grid">
                <label>
                  Account Type
                  <select
                    value={accountForm.accountType}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      accountType: e.target.value
                    })}
                  >
                    <option value="savings">Savings</option>
                    <option value="checking">Checking</option>
                    <option value="fixed_deposit">Fixed Deposit</option>
                  </select>
                </label>

                <label>
                  Initial Deposit
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={accountForm.initialDeposit}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      initialDeposit: e.target.value
                    })}
                    required
                  />
                </label>

                <label>
                  Currency
                  <select
                    value={accountForm.currency}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      currency: e.target.value
                    })}
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </label>

                <label>
                  Branch Name
                  <input
                    value={accountForm.branchName}
                    onChange={e => setAccountForm({
                      ...accountForm,
                      branchName: e.target.value
                    })}
                  />
                </label>
              </div>

              <button className="primary-btn" type="submit" disabled={saving}>
                {saving ? 'Submitting...' : 'Submit Application'}
              </button>
            </form>
          )}

          {accounts.length === 0 ? (
            <div className="empty-accounts">
              <CreditCard size={35} />
              <h3>No bank accounts yet</h3>
              <p>Apply for your first bank account to get started.</p>
            </div>
          ) : (
            <div className="account-list">
              {accounts.map(account => (
                <article className="bank-account-card" key={account._id}>
                  <div className="bank-account-top">
                    <span className="account-icon">
                      <Building2 size={20} />
                    </span>
                    <span className={`account-status status-${account.status}`}>
                      {account.status}
                    </span>
                  </div>

                  <span className="account-type">
                    {account.accountType.replace('_', ' ')}
                  </span>

                  <h3>{account.accountNumber}</h3>

                  <div className="account-balance">
                    {account.currency} {Number(account.balance).toLocaleString(
                      undefined,
                      { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                    )}
                  </div>

                  <div className="account-card-footer">
                    <span>{account.branchName || 'Main Branch'}</span>
                    <span>
                      {account.createdAt
                        ? new Date(account.createdAt).toLocaleDateString()
                        : ''}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
