import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  Lock,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Wallet
} from 'lucide-react'
import {
  createBankAccount,
  getAllCustomers,
  getMyAccounts,
  updateAccountLimits,
  updateAccountStatus
} from '../api'
import { formatCurrency } from '../utils/format'
import { EmptyState, Modal, StatusBadge } from '../components/ui'

export default function AccountsPage({ user, notify }) {
  const isStaff = user?.role === 'bank_staff' || user?.role === 'admin'
  const [accounts, setAccounts] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [openModal, setOpenModal] = useState(false)
  const [limitTarget, setLimitTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const [createForm, setCreateForm] = useState({
    customerId: '',
    accountType: 'savings',
    currency: 'INR',
    initialDeposit: '0',
    branchName: 'Main Branch',
    dailyTransactionLimit: '10000',
    dailyTransferLimit: '5000'
  })

  const [limitForm, setLimitForm] = useState({
    dailyTransactionLimit: '',
    dailyTransferLimit: ''
  })

  const loadAccounts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getMyAccounts({ status: statusFilter, accountType: typeFilter })
      setAccounts(res.accounts || [])
    } catch (err) {
      notify?.(err.message || 'Failed to load bank accounts.', 'error')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, typeFilter, notify])

  useEffect(() => {
    loadAccounts()
  }, [loadAccounts])

  useEffect(() => {
    if (!isStaff) return
    getAllCustomers()
      .then((res) => setCustomers(res.customers || []))
      .catch(() => {})
  }, [isStaff])

  async function handleCreateAccount(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const payload = {
        accountType: createForm.accountType,
        currency: createForm.currency,
        initialDeposit: Number(createForm.initialDeposit) || 0,
        branchName: createForm.branchName
      }
      if (isStaff) {
        if (!createForm.customerId) {
          setBusy(false)
          return notify?.('Please select a customer.', 'error')
        }
        payload.customerId = createForm.customerId
        payload.dailyTransactionLimit = Number(createForm.dailyTransactionLimit)
        payload.dailyTransferLimit = Number(createForm.dailyTransferLimit)
      }
      const res = await createBankAccount(payload)
      notify?.(res.message || 'Account created!', 'success')
      setOpenModal(false)
      loadAccounts()
    } catch (err) {
      notify?.(err.message || 'Failed to create account.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleStatusChange(accountId, nextStatus) {
    try {
      const res = await updateAccountStatus(accountId, nextStatus)
      notify?.(res.message || `Account updated to ${nextStatus}.`, 'success')
      loadAccounts()
    } catch (err) {
      notify?.(err.message || 'Failed to update account status.', 'error')
    }
  }

  async function handleSaveLimits(e) {
    e.preventDefault()
    if (!limitTarget) return
    setBusy(true)
    try {
      const res = await updateAccountLimits(limitTarget._id, {
        dailyTransactionLimit: Number(limitForm.dailyTransactionLimit),
        dailyTransferLimit: Number(limitForm.dailyTransferLimit)
      })
      notify?.(res.message || 'Limits updated!', 'success')
      setLimitTarget(null)
      loadAccounts()
    } catch (err) {
      notify?.(err.message || 'Failed to update limits.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="sb-card">
        <div className="sb-table-toolbar" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="sb-select"
              style={{ width: 160, height: 40 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="frozen">Frozen</option>
              <option value="closed">Closed</option>
            </select>

            <select
              className="sb-select"
              style={{ width: 170, height: 40 }}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All Types</option>
              <option value="savings">Savings</option>
              <option value="checking">Checking</option>
              <option value="fixed_deposit">Fixed Deposit</option>
            </select>
          </div>

          <button type="button" className="sb-btn sb-btn-teal sb-btn-sm" onClick={() => setOpenModal(true)}>
            <Plus size={16} /> {isStaff ? 'Open Customer Account' : 'Request New Account'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="sb-card" style={{ display: 'flex', justifyContent: 'center', padding: 50 }}>
          <div className="sb-spinner" />
        </div>
      ) : accounts.length === 0 ? (
        <div className="sb-card">
          <EmptyState
            icon={Wallet}
            title="No bank accounts found"
            description="Open a new savings, checking, or fixed deposit account to get started."
            action={
              <button type="button" className="sb-btn sb-btn-navy sb-btn-sm" onClick={() => setOpenModal(true)}>
                <Plus size={15} /> Open Account
              </button>
            }
          />
        </div>
      ) : !isStaff ? (
        <div className="sb-grid-accounts">
          {accounts.map((acc) => (
            <div className="sb-account-card" key={acc._id}>
              <div className="sb-account-card-top">
                <div>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                    {acc.accountType?.replace('_', ' ')}
                  </span>
                  <h3 className="tabular" style={{ fontSize: 16, marginTop: 2 }}>{acc.accountNumber}</h3>
                </div>
                <StatusBadge status={acc.status} />
              </div>

              <div className="sb-account-balance tabular">
                {formatCurrency(acc.balance, acc.currency)}
              </div>

              <div className="sb-account-meta-grid">
                <div>Branch: <strong>{acc.branchName || 'Main Branch'}</strong></div>
                <div>Currency: <strong>{acc.currency}</strong></div>
                <div>Daily Tx Limit: <strong className="tabular">{formatCurrency(acc.dailyTransactionLimit ?? 10000, acc.currency, { decimals: 0 })}</strong></div>
                <div>Transfer Limit: <strong className="tabular">{formatCurrency(acc.dailyTransferLimit ?? 5000, acc.currency, { decimals: 0 })}</strong></div>
              </div>

              <div className="sb-account-actions">
                <button
                  type="button"
                  className="sb-btn sb-btn-teal sb-btn-sm"
                  style={{ flex: 1 }}
                  disabled={acc.status !== 'active'}
                  onClick={() => navigate('/transfer')}
                >
                  <ArrowLeftRight size={14} /> Transfer
                </button>
                <button
                  type="button"
                  className="sb-btn sb-btn-outline sb-btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => navigate(`/statements?accountId=${acc._id}`)}
                >
                  Statement
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="sb-card">
          <div className="sb-table-wrap">
            <table className="sb-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Balance</th>
                  <th>Daily Limits</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((acc) => (
                  <tr key={acc._id}>
                    <td>
                      <strong className="tabular">{acc.accountNumber}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{acc.branchName}</div>
                    </td>
                    <td>
                      <strong>{acc.customer?.name || 'Customer'}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{acc.customer?.email}</div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{acc.accountType?.replace('_', ' ')}</td>
                    <td className="tabular" style={{ fontWeight: 700 }}>{formatCurrency(acc.balance, acc.currency)}</td>
                    <td style={{ fontSize: 12 }}>
                      Tx: {formatCurrency(acc.dailyTransactionLimit ?? 10000, acc.currency, { decimals: 0 })}<br />
                      Tr: {formatCurrency(acc.dailyTransferLimit ?? 5000, acc.currency, { decimals: 0 })}
                    </td>
                    <td><StatusBadge status={acc.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {acc.status === 'pending' && (
                          <button type="button" className="sb-btn sb-btn-success sb-btn-sm" onClick={() => handleStatusChange(acc._id, 'active')}>
                            <ShieldCheck size={13} /> Approve
                          </button>
                        )}
                        {acc.status === 'active' && (
                          <button type="button" className="sb-btn sb-btn-danger sb-btn-sm" onClick={() => handleStatusChange(acc._id, 'frozen')}>
                            <Lock size={13} /> Freeze
                          </button>
                        )}
                        {acc.status === 'frozen' && (
                          <button type="button" className="sb-btn sb-btn-success sb-btn-sm" onClick={() => handleStatusChange(acc._id, 'active')}>
                            Unfreeze
                          </button>
                        )}
                        {acc.status !== 'closed' && (
                          <button
                            type="button"
                            className="sb-btn sb-btn-outline sb-btn-sm"
                            onClick={() => {
                              setLimitTarget(acc)
                              setLimitForm({
                                dailyTransactionLimit: String(acc.dailyTransactionLimit ?? 10000),
                                dailyTransferLimit: String(acc.dailyTransferLimit ?? 5000)
                              })
                            }}
                          >
                            <SlidersHorizontal size={13} /> Limits
                          </button>
                        )}
                        {acc.status !== 'closed' && (acc.balance === 0 || acc.status === 'pending') && (
                          <button type="button" className="sb-btn sb-btn-ghost sb-btn-sm" onClick={() => handleStatusChange(acc._id, 'closed')}>
                            Close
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

      <Modal
        open={openModal}
        title={isStaff ? 'Open Customer Account' : 'Request New Bank Account'}
        subtitle={
          isStaff
            ? 'Staff-opened accounts become active immediately'
            : 'Customer account requests are reviewed and approved by bank staff'
        }
        onClose={() => setOpenModal(false)}
      >
        <form className="sb-form-stack" onSubmit={handleCreateAccount}>
          {isStaff && (
            <div className="sb-field">
              <label className="sb-label">Customer</label>
              <select
                className="sb-select"
                value={createForm.customerId}
                onChange={(e) => setCreateForm({ ...createForm, customerId: e.target.value })}
                required
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.user._id || c.user.id} value={c.user._id || c.user.id}>
                    {c.user.name} ({c.user.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="sb-form-grid">
            <div className="sb-field">
              <label className="sb-label">Account Type</label>
              <select
                className="sb-select"
                value={createForm.accountType}
                onChange={(e) => setCreateForm({ ...createForm, accountType: e.target.value })}
              >
                <option value="savings">Savings</option>
                <option value="checking">Checking</option>
                <option value="fixed_deposit">Fixed Deposit</option>
              </select>
            </div>
            <div className="sb-field">
              <label className="sb-label">Currency</label>
              <select
                className="sb-select"
                value={createForm.currency}
                onChange={(e) => setCreateForm({ ...createForm, currency: e.target.value })}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div className="sb-form-grid">
            <div className="sb-field">
              <label className="sb-label">Initial Deposit</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="sb-input"
                value={createForm.initialDeposit}
                onChange={(e) => setCreateForm({ ...createForm, initialDeposit: e.target.value })}
              />
            </div>
            <div className="sb-field">
              <label className="sb-label">Branch Name</label>
              <input
                type="text"
                className="sb-input"
                value={createForm.branchName}
                onChange={(e) => setCreateForm({ ...createForm, branchName: e.target.value })}
              />
            </div>
          </div>

          {isStaff && (
            <div className="sb-form-grid">
              <div className="sb-field">
                <label className="sb-label">Daily Transaction Limit</label>
                <input
                  type="number"
                  min="0"
                  className="sb-input"
                  value={createForm.dailyTransactionLimit}
                  onChange={(e) => setCreateForm({ ...createForm, dailyTransactionLimit: e.target.value })}
                />
              </div>
              <div className="sb-field">
                <label className="sb-label">Daily Transfer Limit</label>
                <input
                  type="number"
                  min="0"
                  className="sb-input"
                  value={createForm.dailyTransferLimit}
                  onChange={(e) => setCreateForm({ ...createForm, dailyTransferLimit: e.target.value })}
                />
              </div>
            </div>
          )}

          <button type="submit" className="sb-btn sb-btn-navy sb-btn-full" disabled={busy}>
            {busy ? 'Creating...' : isStaff ? 'Create Active Account' : 'Submit Account Application'}
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(limitTarget)}
        title="Update Daily Limits"
        subtitle={limitTarget ? `Account ${limitTarget.accountNumber}` : ''}
        onClose={() => setLimitTarget(null)}
      >
        <form className="sb-form-stack" onSubmit={handleSaveLimits}>
          <div className="sb-field">
            <label className="sb-label">Daily Transaction Limit</label>
            <input
              type="number"
              min="0"
              className="sb-input"
              value={limitForm.dailyTransactionLimit}
              onChange={(e) => setLimitForm({ ...limitForm, dailyTransactionLimit: e.target.value })}
              required
            />
          </div>
          <div className="sb-field">
            <label className="sb-label">Daily Transfer Limit</label>
            <input
              type="number"
              min="0"
              className="sb-input"
              value={limitForm.dailyTransferLimit}
              onChange={(e) => setLimitForm({ ...limitForm, dailyTransferLimit: e.target.value })}
              required
            />
          </div>
          <button type="submit" className="sb-btn sb-btn-teal sb-btn-full" disabled={busy}>
            {busy ? 'Saving...' : 'Save Limits'}
          </button>
        </form>
      </Modal>
    </>
  )
}
