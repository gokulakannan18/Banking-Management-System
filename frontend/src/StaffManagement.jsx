import { useEffect, useState } from 'react'
import {
  Users, CreditCard, RefreshCw, Search, ShieldCheck,
  CheckCircle2, XCircle, Plus, LockKeyhole, Ban
} from 'lucide-react'
import {
  getAllCustomers,
  getCustomerDetails,
  updateCustomerKyc,
  getMyAccounts,
  createBankAccount,
  updateAccountStatus
} from './api'

export default function StaffManagement({ forcedTab }) {
  const [activeTab, setActiveTab] = useState(forcedTab || 'customers')
  const [customers, setCustomers] = useState([])
  const [accounts, setAccounts] = useState([])
  const [search, setSearch] = useState('')
  const [kycFilter, setKycFilter] = useState('')
  const [accountStatusFilter, setAccountStatusFilter] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [kycNotes, setKycNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [showOpenForm, setShowOpenForm] = useState(false)
  const [openForm, setOpenForm] = useState({
    customerId: '',
    accountType: 'savings',
    initialDeposit: 0,
    currency: 'USD',
    branchName: 'Main Branch'
  })

  useEffect(() => {
    if (forcedTab) setActiveTab(forcedTab)
  }, [forcedTab])

  async function loadAll() {
    setLoading(true)
    setError('')
    try {
      const [custRes, accRes] = await Promise.all([
        getAllCustomers({ search: search.trim(), kycStatus: kycFilter }),
        getMyAccounts({ status: accountStatusFilter })
      ])
      setCustomers(custRes.customers || [])
      setAccounts(accRes.accounts || [])
    } catch (err) {
      setError(err.message || 'Unable to load customer and account records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [kycFilter, accountStatusFilter])

  async function handleInspectCustomer(customerId) {
    setError('')
    setMessage('')
    try {
      const detail = await getCustomerDetails(customerId)
      setSelectedCustomer(detail)
      setKycNotes(detail.profile?.kycNotes || '')
    } catch (err) {
      setError(err.message || 'Unable to load customer details.')
    }
  }

  async function handleKycDecision(customerId, kycStatus) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await updateCustomerKyc(customerId, kycStatus, kycNotes)
      setMessage(res.message || `Customer KYC marked ${kycStatus}.`)
      await handleInspectCustomer(customerId)
      await loadAll()
    } catch (err) {
      setError(err.message || 'Unable to update KYC status.')
    } finally {
      setBusy(false)
    }
  }

  async function handleOpenAccount(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await createBankAccount({
        ...openForm,
        initialDeposit: Number(openForm.initialDeposit)
      })
      setMessage(res.message || 'Bank account created successfully.')
      setShowOpenForm(false)
      setOpenForm({
        customerId: '',
        accountType: 'savings',
        initialDeposit: 0,
        currency: 'USD',
        branchName: 'Main Branch'
      })
      await loadAll()
    } catch (err) {
      setError(err.message || 'Unable to open bank account.')
    } finally {
      setBusy(false)
    }
  }

  async function handleAccountStatus(accountId, status) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await updateAccountStatus(accountId, status)
      setMessage(res.message || `Account updated to ${status}.`)
      await loadAll()
    } catch (err) {
      setError(err.message || 'Unable to update account status.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="customer-management">
      <div className="customer-heading">
        <div>
          <span className="form-kicker">OPERATIONS CONSOLE</span>
          <h2>Customer Profiles, KYC & Account Management</h2>
          <p>Review customer profiles, verify KYC documents, and manage bank accounts.</p>
        </div>

        <button type="button" className="refresh-btn" onClick={loadAll}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="customer-tabs">
        <button
          type="button"
          className={activeTab === 'customers' ? 'active' : ''}
          onClick={() => setActiveTab('customers')}
        >
          <Users size={17} /> Customers & KYC ({customers.length})
        </button>
        <button
          type="button"
          className={activeTab === 'accounts' ? 'active' : ''}
          onClick={() => setActiveTab('accounts')}
        >
          <CreditCard size={17} /> Bank Accounts ({accounts.length})
        </button>
      </div>

      {loading ? (
        <div className="customer-loading">Loading banking operations data...</div>
      ) : activeTab === 'customers' ? (
        <div>
          <div className="toolbar-row">
            <form
              className="search-box"
              onSubmit={e => {
                e.preventDefault()
                loadAll()
              }}
            >
              <Search size={16} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search customer by name or email..."
              />
              <button type="submit" className="secondary-btn">Search</button>
            </form>

            <select
              className="filter-select"
              value={kycFilter}
              onChange={e => setKycFilter(e.target.value)}
            >
              <option value="">All KYC Statuses</option>
              <option value="pending">Pending KYC</option>
              <option value="verified">Verified KYC</option>
              <option value="rejected">Rejected KYC</option>
            </select>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>ID Document</th>
                  <th>KYC Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="empty-cell">No matching customers found.</td>
                  </tr>
                ) : customers.map(({ user, profile }) => {
                  const status = profile?.kycStatus || 'pending'
                  return (
                    <tr key={user.id}>
                      <td>
                        <strong>{user.name}</strong>
                        <div className="cell-sub">{user.email}</div>
                      </td>
                      <td>{profile?.phone || '—'}</td>
                      <td>
                        {profile?.idNumber
                          ? `${profile.idType.replace('_', ' ')} · ${profile.idNumber}`
                          : 'Not submitted'}
                      </td>
                      <td>
                        <span className={`kyc-status status-${status}`}>{status}</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => handleInspectCustomer(user.id)}
                        >
                          Inspect / Review
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {selectedCustomer && (
            <div className="management-panel detail-drawer">
              <div className="management-panel-heading">
                <div>
                  <h3>{selectedCustomer.user?.name}</h3>
                  <p>{selectedCustomer.user?.email}</p>
                </div>
                <span className={`kyc-status status-${selectedCustomer.profile?.kycStatus || 'pending'}`}>
                  <ShieldCheck size={15} />
                  KYC: {selectedCustomer.profile?.kycStatus || 'pending'}
                </span>
              </div>

              <div className="detail-grid">
                <div>
                  <span className="detail-label">Phone</span>
                  <strong>{selectedCustomer.profile?.phone || 'Not provided'}</strong>
                </div>
                <div>
                  <span className="detail-label">Date of Birth</span>
                  <strong>
                    {selectedCustomer.profile?.dateOfBirth
                      ? new Date(selectedCustomer.profile.dateOfBirth).toLocaleDateString()
                      : 'Not provided'}
                  </strong>
                </div>
                <div>
                  <span className="detail-label">Address</span>
                  <strong>
                    {selectedCustomer.profile?.address?.city
                      ? [
                          selectedCustomer.profile.address.street,
                          selectedCustomer.profile.address.city,
                          selectedCustomer.profile.address.state,
                          selectedCustomer.profile.address.country
                        ].filter(Boolean).join(', ')
                      : 'Not provided'}
                  </strong>
                </div>
                <div>
                  <span className="detail-label">ID Document</span>
                  <strong>
                    {selectedCustomer.profile?.idNumber
                      ? `${selectedCustomer.profile.idType} (${selectedCustomer.profile.idNumber})`
                      : 'Not submitted'}
                  </strong>
                </div>
              </div>

              <div className="kyc-review-box">
                <label>
                  KYC Review Notes
                  <input
                    value={kycNotes}
                    onChange={e => setKycNotes(e.target.value)}
                    placeholder="Optional verification or rejection note..."
                  />
                </label>
                <div className="btn-row">
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={busy || !selectedCustomer.profile?.idNumber}
                    onClick={() => handleKycDecision(selectedCustomer.user.id, 'verified')}
                  >
                    <CheckCircle2 size={16} /> Verify KYC
                  </button>
                  <button
                    type="button"
                    className="danger-btn"
                    disabled={busy || !selectedCustomer.profile?.idNumber}
                    onClick={() => handleKycDecision(selectedCustomer.user.id, 'rejected')}
                  >
                    <XCircle size={16} /> Reject KYC
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="toolbar-row">
            <select
              className="filter-select"
              value={accountStatusFilter}
              onChange={e => setAccountStatusFilter(e.target.value)}
            >
              <option value="">All Account Statuses</option>
              <option value="pending">Pending Approval</option>
              <option value="active">Active</option>
              <option value="frozen">Frozen</option>
              <option value="closed">Closed</option>
            </select>

            <button
              type="button"
              className="primary-btn"
              onClick={() => setShowOpenForm(v => !v)}
            >
              <Plus size={16} /> {showOpenForm ? 'Cancel' : 'Open Account for Customer'}
            </button>
          </div>

          {showOpenForm && (
            <form className="management-panel account-form" onSubmit={handleOpenAccount}>
              <h3>Open Active Customer Account</h3>
              <div className="management-grid">
                <label>
                  Customer
                  <select
                    value={openForm.customerId}
                    onChange={e => setOpenForm({ ...openForm, customerId: e.target.value })}
                    required
                  >
                    <option value="">Select customer...</option>
                    {customers.map(({ user }) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.email})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Account Type
                  <select
                    value={openForm.accountType}
                    onChange={e => setOpenForm({ ...openForm, accountType: e.target.value })}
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
                    value={openForm.initialDeposit}
                    onChange={e => setOpenForm({ ...openForm, initialDeposit: e.target.value })}
                    required
                  />
                </label>

                <label>
                  Currency
                  <select
                    value={openForm.currency}
                    onChange={e => setOpenForm({ ...openForm, currency: e.target.value })}
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </label>
              </div>
              <button className="primary-btn" type="submit" disabled={busy}>
                {busy ? 'Creating...' : 'Create Active Account'}
              </button>
            </form>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Balance</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-cell">No bank accounts found.</td>
                  </tr>
                ) : accounts.map(account => (
                  <tr key={account._id}>
                    <td>
                      <strong>{account.accountNumber}</strong>
                      <div className="cell-sub">{account.branchName}</div>
                    </td>
                    <td>
                      <strong>{account.customer?.name || 'Customer'}</strong>
                      <div className="cell-sub">{account.customer?.email}</div>
                    </td>
                    <td className="capitalize">{account.accountType.replace('_', ' ')}</td>
                    <td>
                      <strong>
                        {account.currency} {Number(account.balance).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </strong>
                    </td>
                    <td>
                      <span className={`account-status status-${account.status}`}>{account.status}</span>
                    </td>
                    <td>
                      <div className="btn-row">
                        {account.status !== 'active' && account.status !== 'closed' && (
                          <button
                            type="button"
                            className="secondary-btn"
                            disabled={busy}
                            onClick={() => handleAccountStatus(account._id, 'active')}
                          >
                            <CheckCircle2 size={14} /> Activate
                          </button>
                        )}
                        {account.status === 'active' && (
                          <button
                            type="button"
                            className="secondary-btn"
                            disabled={busy}
                            onClick={() => handleAccountStatus(account._id, 'frozen')}
                          >
                            <LockKeyhole size={14} /> Freeze
                          </button>
                        )}
                        {account.status !== 'closed' && (
                          <button
                            type="button"
                            className="danger-btn"
                            disabled={busy}
                            onClick={() => handleAccountStatus(account._id, 'closed')}
                          >
                            <Ban size={14} /> Close
                          </button>
                        )}
                      </div>
                    </td>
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
